import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import http from 'http';

const API_BASE = process.env.OLAI_ORCHESTRATOR_URL || 'http://localhost:6547';

interface RunLocalOptions {
    runner: string;
    modelPath: string;
    input: any;
    timeout?: number;
}

interface RunApiOptions {
    model?: string;
    prompt: string | any;
    timeout?: number;
}

export class LocalRunnerService {

    async runLocal(opts: RunLocalOptions): Promise<{ success: boolean; output?: any; error?: string; duration: number; rawOutput?: string }> {
        const { runner, modelPath, input, timeout = 3600000 } = opts;
        const startTime = Date.now();
        const projectPath = process.cwd();

        const isWin = process.platform === 'win32';
        const venvPython = path.join(projectPath, 'ai', 'venvs', runner, isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');

        if (!fs.existsSync(venvPython)) {
            throw new Error(`Venv not set up for runner "${runner}".`);
        }

        const runnerScript = path.join(projectPath, 'ai', 'runners', `${runner}.py`);
        if (!fs.existsSync(runnerScript)) {
            throw new Error(`Runner script not found: ${runnerScript}.`);
        }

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
                env: { ...process.env, PYTHONUNBUFFERED: '1' }
            });

            const timer = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    proc.kill('SIGKILL');
                    reject(new Error(`Runner "${runner}" timed out after ${timeout}ms`));
                }
            }, timeout);

            proc.stdout?.on('data', chunk => { stdout += chunk.toString(); });
            proc.stderr?.on('data', chunk => {
                stderr += chunk.toString();
                process.stderr.write(`[${runner}] ${chunk.toString()}`);
            });

            proc.on('close', (code) => {
                clearTimeout(timer);
                if (resolved) return;
                resolved = true;
                const duration = Date.now() - startTime;

                if (code !== 0) {
                    return resolve({ success: false, error: `Process exited with code ${code}: ${stderr.substring(0, 500)}`, duration });
                }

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
                    resolve({ success: false, error: 'No valid JSON output from runner', rawOutput: stdout.substring(0, 1000), duration });
                }
            });

            proc.on('error', (err) => {
                clearTimeout(timer);
                if (!resolved) {
                    resolved = true;
                    reject(err);
                }
            });

            proc.stdin?.write(payload);
            proc.stdin?.end();
        });
    }

    async runAPI(opts: RunApiOptions): Promise<any> {
        const { model = 'chatgpt', prompt, timeout = 0 } = opts;
        const startTime = Date.now();

        return new Promise((resolve, reject) => {
            const payload = JSON.stringify({ model, prompt });
            try {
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
                                output: { text: data.text || '', json: data.json || null, model: data.model || model },
                                duration,
                                via: 'api'
                            });
                        } catch {
                            resolve({ success: false, error: `Invalid API response: ${body.substring(0, 200)}`, duration, via: 'api' });
                        }
                    });
                });

                req.on('error', e => reject(new Error(`API unreachable: ${e.message}`)));
                req.on('timeout', () => { req.destroy(); reject(new Error('API timeout')); });
                req.write(payload);
                req.end();
            } catch (e) { reject(e); }
        });
    }

    async execute(routingDecision: any, input: any): Promise<any> {
        const projectPath = process.cwd();

        if (routingDecision.backend === 'local') {
            const modelDir = path.join(projectPath, 'ai', 'models', routingDecision.modelId.replace(/\//g, '--'));
            const modelPath = routingDecision.filename ? path.join(modelDir, routingDecision.filename) : modelDir;

            try {
                const result = await this.runLocal({
                    runner: routingDecision.runner,
                    modelPath,
                    input,
                    timeout: input.timeout || 300000
                });

                if (result.success) return result;
                console.warn(`[LocalRunner] Local execution failed, trying API fallback...`);
            } catch (e: any) {
                console.warn(`[LocalRunner] Local execution error: ${e.message}. Falling back to API.`);
            }
        }

        if (routingDecision.backend === 'api' || routingDecision.via) {
            return this.runAPI({
                model: routingDecision.model || 'chatgpt',
                prompt: input.prompt || JSON.stringify(input)
            });
        }

        return { success: false, error: `No execution path for backend="${routingDecision.backend}"` };
    }
}

export const localRunnerService = new LocalRunnerService();
