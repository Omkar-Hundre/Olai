const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

/**
 * OLAI Local Runner
 * ==================
 * Executes AI model inference by spawning Python subprocesses
 * from the project's per-modality venvs.
 *
 * Also handles API fallback calls to :6547 when local is unavailable.
 *
 * Communication protocol with Python scripts:
 *   - Input:  JSON on stdin (one-shot)
 *   - Output: JSON on stdout (last line)
 *   - Errors: stderr for logging
 */

const API_BASE = process.env.OLAI_ORCHESTRATOR_URL || 'http://localhost:6547';

class LocalRunner {

    /**
     * Run a model inference task.
     * @param {Object} opts
     * @param {string} opts.projectPath  - Project root directory
     * @param {string} opts.runner       - Runner script name (e.g. 'text_gen')
     * @param {string} opts.modelPath    - Path to the model file/directory
     * @param {Object} opts.input        - Input data for the model
     * @param {number} opts.timeout      - Timeout in ms (default: 300000 = 5 min)
     * @returns {Promise<Object>}        - { success, output, error, duration }
     */
    async runLocal(opts) {
        const {
            projectPath,
            runner,
            modelPath,
            input,
            timeout = 3600000 // Increased default to 1 hour for unrestricted testing
        } = opts;

        const startTime = Date.now();

        // Find the venv python for this runner
        const isWin = process.platform === 'win32';
        const venvPython = path.join(projectPath, 'ai', 'venvs', runner,
            isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');

        if (!fs.existsSync(venvPython)) {
            throw new Error(`Venv not set up for runner "${runner}". Run modelManager.setupVenv() first.`);
        }

        // Find the runner script
        const runnerScript = path.join(projectPath, 'ai', 'runners', `${runner}.py`);
        if (!fs.existsSync(runnerScript)) {
            throw new Error(`Runner script not found: ${runnerScript}. Run modelManager.copyRunner() first.`);
        }

        // Build the input payload
        const payload = JSON.stringify({
            model_path: modelPath,
            ...input
        });

        return new Promise((resolve, reject) => {
            let stdout = '';
            let stderr = '';
            let resolved = false;

            const proc = spawn(venvPython, [runnerScript], {
                cwd: path.join(projectPath, 'ai'),
                stdio: ['pipe', 'pipe', 'pipe'],
                env: {
                    ...process.env,
                    PYTHONUNBUFFERED: '1'
                }
            });

            const timer = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    proc.kill('SIGKILL');
                    reject(new Error(`Runner "${runner}" timed out after ${timeout}ms`));
                }
            }, timeout);

            proc.stdout.on('data', chunk => { stdout += chunk.toString(); });
            proc.stderr.on('data', chunk => {
                stderr += chunk.toString();
                // Forward stderr to console for debugging
                process.stderr.write(`[${runner}] ${chunk.toString()}`);
            });

            proc.on('close', (code) => {
                clearTimeout(timer);
                if (resolved) return;
                resolved = true;

                const duration = Date.now() - startTime;

                if (code !== 0) {
                    return resolve({
                        success: false,
                        error: `Process exited with code ${code}: ${stderr.substring(0, 500)}`,
                        duration
                    });
                }

                // Parse the last valid JSON line from stdout
                const lines = stdout.trim().split('\n');
                let result = null;
                for (let i = lines.length - 1; i >= 0; i--) {
                    try {
                        result = JSON.parse(lines[i].trim());
                        break;
                    } catch { }
                }

                if (result) {
                    resolve({ success: true, output: result, duration });
                } else {
                    resolve({
                        success: false,
                        error: 'No valid JSON output from runner',
                        rawOutput: stdout.substring(0, 1000),
                        duration
                    });
                }
            });

            proc.on('error', (err) => {
                clearTimeout(timer);
                if (!resolved) {
                    resolved = true;
                    reject(err);
                }
            });

            // Send input payload via stdin
            proc.stdin.write(payload);
            proc.stdin.end();
        });
    }

    /**
     * Run a task via the :6547 API fallback.
     * @param {Object} opts
     * @param {string} opts.model   - 'chatgpt' | 'gemini' | 'claude'
     * @param {string} opts.prompt  - The prompt text
     * @param {number} opts.timeout - Timeout in ms
     * @returns {Promise<Object>}
     */
    async runAPI(opts) {
        const { model = 'chatgpt', prompt, timeout = 0 } = opts; // 0 = No timeout in http.request
        const startTime = Date.now();

        return new Promise((resolve, reject) => {
            const payload = JSON.stringify({ model, prompt });
            const url = new URL('/v1/chat/completions', API_BASE);

            const req = http.request({
                hostname: url.hostname,
                port: url.port,
                path: url.pathname,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(payload)
                },
                timeout
            }, (res) => {
                let body = '';
                res.on('data', c => body += c);
                res.on('end', () => {
                    const duration = Date.now() - startTime;
                    try {
                        const data = JSON.parse(body);
                        resolve({
                            success: true,
                            output: {
                                text: data.text || '',
                                json: data.json || null,
                                model: data.model || model
                            },
                            duration,
                            via: 'api'
                        });
                    } catch {
                        resolve({
                            success: false,
                            error: `Invalid API response: ${body.substring(0, 200)}`,
                            duration,
                            via: 'api'
                        });
                    }
                });
            });

            req.on('error', e => reject(new Error(`API unreachable: ${e.message}`)));
            req.on('timeout', () => { req.destroy(); reject(new Error('API timeout')); });

            req.write(payload);
            req.end();
        });
    }

    /**
     * Unified execution: tries local first, falls back to API.
     * @param {Object} routingDecision - From modelRouter.route()
     * @param {Object} input           - Task-specific input
     * @param {string} projectPath     - Project root
     * @returns {Promise<Object>}
     */
    async execute(routingDecision, input, projectPath) {
        if (routingDecision.backend === 'local') {
            const modelDir = path.join(projectPath, 'ai', 'models',
                routingDecision.modelId.replace(/\//g, '--'));

            const modelPath = routingDecision.filename
                ? path.join(modelDir, routingDecision.filename)
                : modelDir;

            try {
                const result = await this.runLocal({
                    projectPath,
                    runner: routingDecision.runner,
                    modelPath,
                    input,
                    timeout: input.timeout || 300000
                });

                if (result.success) return result;

                // Local failed — try API fallback if available
                console.warn(`[LocalRunner] Local execution failed, trying API fallback...`);
            } catch (e) {
                console.warn(`[LocalRunner] Local execution error: ${e.message}. Falling back to API.`);
            }
        }

        // API execution
        if (routingDecision.backend === 'api' || routingDecision.via) {
            return this.runAPI({
                model: routingDecision.model || 'chatgpt',
                prompt: input.prompt || JSON.stringify(input)
            });
        }

        return { success: false, error: `No execution path for backend="${routingDecision.backend}"` };
    }
}

module.exports = new LocalRunner();
