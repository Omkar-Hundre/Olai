const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');

/**
 * OLAI Model Manager
 * ====================
 * Per-project model lifecycle: download, venv setup, dependency install, validation.
 */
class ModelManager {

    constructor() {
        this.runnersSourceDir = path.join(__dirname, '..', 'runners');
        this.pythonCmd = null; // Will be detected
    }

    /**
     * Initialize the AI folder structure for a project.
     */
    async initProject(projectPath, techPlan) {
        const aiDir = path.join(projectPath, 'ai');
        const modelsDir = path.join(aiDir, 'models');
        const venvsDir = path.join(aiDir, 'venvs');
        const runnersDir = path.join(aiDir, 'runners');
        const configPath = path.join(aiDir, 'config.json');

        [aiDir, modelsDir, venvsDir, runnersDir].forEach(d => {
            if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
        });

        const pipelines = techPlan?.aiRequirements?.pipelines || [];

        const config = {
            projectPath,
            pipelines: pipelines.map(p => ({
                name: p.name,
                type: p.type,
                model: p.model,
                preferLocal: p.preferLocal !== false,
                localModel: null,
                apiModel: null,
                status: 'pending'
            })),
            systemSpec: null,
            createdAt: new Date().toISOString()
        };

        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
        console.log(`[ModelManager] AI directory initialized: ${aiDir}`);

        return { aiDir, modelsDir, venvsDir, runnersDir, config };
    }

    /**
     * Download a model from HuggingFace Hub.
     */
    async downloadModel(projectPath, modelSpec, logger = null) {
        const log = (msg) => {
            console.log(msg);
            if (logger) logger(msg);
        };

        const modelsDir = path.join(projectPath, 'ai', 'models');
        const modelDir = path.join(modelsDir, modelSpec.id.replace(/\//g, '--'));

        if (fs.existsSync(modelDir)) {
            const files = fs.readdirSync(modelDir);
            if (files.length > 0) {
                log(`[ModelManager] Model already downloaded: ${modelSpec.id}`);
                return modelDir;
            }
        }

        fs.mkdirSync(modelDir, { recursive: true });

        // Strategy 1: GGUF single file download
        if (modelSpec.filename && modelSpec.filename.endsWith('.gguf')) {
            const url = `https://huggingface.co/${modelSpec.id}/resolve/main/${modelSpec.filename}`;
            const destPath = path.join(modelDir, modelSpec.filename);
            log(`[ModelManager] Downloading GGUF: ${url}`);
            await this._downloadFile(url, destPath);
            return modelDir;
        }

        // Strategy 2: Use huggingface_hub Python library
        try {
            const pip = this._getPipCmd(projectPath);
            log(`[ModelManager] Ensuring huggingface_hub is installed...`);
            execSync(`${pip} install huggingface_hub`, { stdio: 'pipe', timeout: 300000 });

            const python = this._getPythonCmd();
            const dlScript = `
from huggingface_hub import snapshot_download
snapshot_download("${modelSpec.id}", local_dir="${modelDir.replace(/\\/g, '/')}", local_dir_use_symlinks=False)
print("DOWNLOAD_COMPLETE")
`;
            const tmpScript = path.join(modelDir, '__download.py');
            fs.writeFileSync(tmpScript, dlScript);

            log(`[ModelManager] Starting snapshot download for ${modelSpec.id}...`);
            await new Promise((resolve, reject) => {
                const child = spawn(python, [tmpScript], {
                    cwd: modelDir,
                    env: { ...process.env, HF_HUB_DISABLE_XET: '1' },
                    timeout: 7200000 // 2 hours
                });

                child.stdout.on('data', (data) => {
                    data.toString().split('\n').forEach(line => line.trim() && log(`[HF_DL] ${line}`));
                });

                child.stderr.on('data', (data) => {
                    data.toString().split('\n').forEach(line => line.trim() && log(`[HF_DL_ERR] ${line}`));
                });

                child.on('close', (code) => {
                    if (code === 0) {
                        log(`[ModelManager] HuggingFace snapshot download complete for ${modelSpec.id}.`);
                        resolve();
                    } else {
                        reject(new Error(`HuggingFace snapshot download failed with exit code ${code}`));
                    }
                });

                child.on('error', (err) => {
                    reject(new Error(`Failed to start HuggingFace download process: ${err.message}`));
                });
            });

            try { fs.unlinkSync(tmpScript); } catch { }
            return modelDir;
        } catch (e) {
            console.error(`[ModelManager] HuggingFace download failed: ${e.message}`);
            throw e;
        }
    }

    /**
     * Set up a Python venv and install requirements.
     */
    async setupVenv(projectPath, runnerName, requirements, logger = null) {
        const log = (msg) => {
            console.log(msg);
            if (logger) logger(msg);
        };
        const venvPath = path.join(projectPath, 'ai', 'venvs', runnerName);
        const isWin = process.platform === 'win32';
        const pythonInVenv = path.join(venvPath, isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');

        if (!fs.existsSync(pythonInVenv)) {
            const systemPython = this._getPythonCmd();
            log(`[ModelManager] Creating venv: ${venvPath}`);
            execSync(`${systemPython} -m venv "${venvPath}"`, { stdio: 'pipe', timeout: 300000 });
        }

        const reqPath = path.join(projectPath, 'ai', 'runners', `${runnerName}_requirements.txt`);
        if (!fs.existsSync(path.dirname(reqPath))) fs.mkdirSync(path.dirname(reqPath), { recursive: true });
        fs.writeFileSync(reqPath, requirements.join('\n'));

        log(`[ModelManager] Installing dependencies for ${runnerName}...`);
        try {
            execSync(`"${pythonInVenv}" -m pip install --upgrade pip`, { stdio: 'pipe', timeout: 120000 });
            execSync(`"${pythonInVenv}" -m pip install -r "${reqPath}" --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu`, {
                stdio: 'pipe',
                timeout: 1800000 // 30 mins
            });
        } catch (e) {
            console.error(`[ModelManager] Pip install failed: ${e.message}`);
            throw e;
        }

        return { venvPath, pythonPath: pythonInVenv };
    }

    copyRunner(projectPath, runnerName) {
        const src = path.join(this.runnersSourceDir, runnerName);
        const dest = path.join(projectPath, 'ai', 'runners', runnerName);
        if (fs.existsSync(src)) {
            fs.copyFileSync(src, dest);
            console.log(`[ModelManager] Copied runner: ${runnerName}`);
        }
    }

    _getPythonCmd() {
        if (this.pythonCmd) return this.pythonCmd;
        for (const cmd of ['python', 'python3', 'py']) {
            try {
                execSync(`${cmd} --version`, { stdio: 'pipe', timeout: 5000 });
                this.pythonCmd = cmd;
                return cmd;
            } catch { }
        }
        throw new Error('Python 3.10+ required');
    }

    _getPipCmd(projectPath) {
        const python = this._getPythonCmd();
        return `${python} -m pip`;
    }

    _downloadFile(url, destPath) {
        return new Promise((resolve, reject) => {
            const file = fs.createWriteStream(destPath);
            const client = url.startsWith('https') ? https : http;
            client.get(url, (res) => {
                if (res.statusCode === 301 || res.statusCode === 302) {
                    file.close();
                    fs.unlinkSync(destPath);
                    return this._downloadFile(res.headers.location, destPath).then(resolve).catch(reject);
                }
                if (res.statusCode !== 200) {
                    file.close();
                    fs.unlinkSync(destPath);
                    return reject(new Error(`HTTP ${res.statusCode}`));
                }
                res.pipe(file);
                file.on('finish', () => { file.close(); resolve(destPath); });
            }).on('error', (err) => {
                file.close();
                try { fs.unlinkSync(destPath); } catch { }
                reject(err);
            });
        });
    }

    getProjectAIStatus(projectPath) {
        const configPath = path.join(projectPath, 'ai', 'config.json');
        if (!fs.existsSync(configPath)) return { initialized: false };
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return { initialized: true, pipelines: config.pipelines, config };
    }
}

module.exports = new ModelManager();
