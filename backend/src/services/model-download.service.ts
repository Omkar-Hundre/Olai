import { spawn, execSync, exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { prisma } from '../db/client';
import { v4 as uuidv4 } from 'uuid';
import { systemService } from './system.service';
import { promisify } from 'util';

const execAsync = promisify(exec);

export class ModelDownloadService {
    private activeProcesses: Map<string, any> = new Map();

    async downloadModel(userId: string, modelId: string, modelName: string, task: string, estimatedSize: number) {
        const downloadId = uuidv4();

        await prisma.activeDownload.create({
            data: {
                userId,
                downloadId,
                modelId,
                modelName,
                task,
                estimatedSize: BigInt(estimatedSize || 0),
                status: 'downloading',
            }
        });

        // Ensure Python and Hub are ready
        try {
            await this.ensureHuggingFaceHub();
        } catch (e) {
            console.error("Failed to ensure HF hub:", e);
        }

        const scriptPath = path.join(process.cwd(), 'scripts', 'download_model.py');
        const storageDir = path.join(process.cwd(), 'ai', 'models');

        if (!fs.existsSync(storageDir)) {
            fs.mkdirSync(storageDir, { recursive: true });
        }

        const pythonCmd = await this.getPythonCmd();
        const child = spawn(pythonCmd, [scriptPath, '--model_id', modelId, '--storage_dir', storageDir]);
        this.activeProcesses.set(downloadId, child);

        child.stdout.on('data', async (data) => {
            try {
                const output = data.toString();
                const parts = output.split('\n').filter((p: string) => p.trim());
                for (const part of parts) {
                    if (part.startsWith('{')) {
                        const parsed = JSON.parse(part);
                        if (parsed.status === 'downloading' || parsed.status === 'completed') {
                            await prisma.activeDownload.update({
                                where: { downloadId },
                                data: {
                                    status: parsed.status,
                                    progress: parsed.progress
                                }
                            });

                            if (parsed.status === 'completed') {
                                await prisma.downloadedModel.create({
                                    data: {
                                        userId,
                                        modelId,
                                        modelName,
                                        modelType: task,
                                        provider: 'huggingface',
                                        description: '',
                                        task,
                                        size: BigInt(estimatedSize || 0),
                                        localPath: path.join(storageDir, modelId.replace('/', '--')),
                                        fileName: modelId.replace('/', '--'),
                                        status: 'active'
                                    }
                                });
                                this.activeProcesses.delete(downloadId);
                                await prisma.activeDownload.delete({ where: { downloadId } });
                            }
                        } else if (parsed.status === 'error') {
                            await prisma.activeDownload.update({
                                where: { downloadId },
                                data: { status: 'error', error: parsed.error }
                            });
                            this.activeProcesses.delete(downloadId);
                        }
                    }
                }
            } catch (e) { }
        });

        child.on('close', async (code) => {
            if (code !== 0 && this.activeProcesses.has(downloadId)) {
                await prisma.activeDownload.update({
                    where: { downloadId },
                    data: { status: 'error', error: 'Process exited with code ' + code }
                });
            }
            this.activeProcesses.delete(downloadId);
        });

        return { downloadId };
    }

    async getDownloadProgress(downloadId: string) {
        const download = await prisma.activeDownload.findUnique({
            where: { downloadId }
        });

        if (!download) return { status: 'error', error: 'Download not found or was cancelled' };
        return { status: download.status, progress: download.progress, error: download.error };
    }

    async cancelDownload(downloadId: string) {
        const child = this.activeProcesses.get(downloadId);
        if (child) {
            child.kill();
            this.activeProcesses.delete(downloadId);
        }
        await prisma.activeDownload.delete({ where: { downloadId } }).catch(() => { });
    }

    async getActiveDownloadsByUser(userId: string) {
        const downloads = await prisma.activeDownload.findMany({ where: { userId } });
        return downloads.map((d: any) => ({
            ...d,
            downloadedSize: Number(d.downloadedSize || 0),
            totalSize: Number(d.totalSize || 0),
            estimatedSize: Number(d.estimatedSize || 0)
        }));
    }

    async restoreActiveDownloads() {
        await prisma.activeDownload.updateMany({
            where: { status: { in: ['downloading', 'pending'] } },
            data: { status: 'error', error: 'Server restarted during download' }
        });
    }

    // --- Advanced Venv & Runner Capabilities ---

    private cachedPythonCmd: string | null = null;

    async getPythonCmd(): Promise<string> {
        if (this.cachedPythonCmd) return this.cachedPythonCmd;

        // Use systemService's collectSystemInfo indirectly if needed, or query again
        const cmds = ['python', 'python3', 'py'];
        for (const cmd of cmds) {
            try {
                await execAsync(`${cmd} --version`);
                this.cachedPythonCmd = cmd;
                return cmd;
            } catch { }
        }
        return 'python';
    }

    async ensureHuggingFaceHub() {
        const python = await this.getPythonCmd();
        try {
            await execAsync(`${python} -m pip install huggingface_hub`);
        } catch (e) {
            console.error('Failed to install huggingface_hub', e);
        }
    }

    async setupVenv(runnerName: string): Promise<{ venvPath: string, pythonPath: string }> {
        const aiDir = path.join(process.cwd(), 'ai');
        const venvPath = path.join(aiDir, 'venvs', runnerName);
        const isWin = process.platform === 'win32';
        const pythonInVenv = path.join(venvPath, isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');

        if (!fs.existsSync(pythonInVenv)) {
            console.log(`[ModelManager] Creating virtual environment for ${runnerName} at ${venvPath}`);
            const systemPython = await this.getPythonCmd();
            try {
                // Ensure parent directory exists
                fs.mkdirSync(path.dirname(venvPath), { recursive: true });
                await execAsync(`${systemPython} -m venv "${venvPath}"`);
            } catch (e) {
                console.error('[ModelManager] Failed to create venv', e);
                throw e;
            }
        }

        // Copy requirement spec from runner directory
        const reqSrc = path.join(process.cwd(), 'ai', 'runners', 'requirements', `${runnerName}.txt`);
        const reqDest = path.join(aiDir, 'runners', `${runnerName}_requirements.txt`);

        if (fs.existsSync(reqSrc)) {
            fs.mkdirSync(path.dirname(reqDest), { recursive: true });
            fs.copyFileSync(reqSrc, reqDest);

            console.log(`[ModelManager] Installing dependencies for ${runnerName}...`);
            try {
                // Determine if we need torch index based on hardware
                const sysInfo = await systemService.collectSystemInfo();
                const capabilities = sysInfo.capabilities;
                let indexUrl = 'https://download.pytorch.org/whl/cpu';

                if (capabilities?.preferredBackend === 'cuda') {
                    indexUrl = 'https://download.pytorch.org/whl/cu118';
                }

                await execAsync(`"${pythonInVenv}" -m pip install --upgrade pip`);

                // We use --extra-index-url to provide fallback logic if CUDA is needed
                await execAsync(`"${pythonInVenv}" -m pip install -r "${reqDest}" --extra-index-url ${indexUrl}`);
                console.log(`[ModelManager] Dependencies installed for ${runnerName}.`);
            } catch (e) {
                console.error(`[ModelManager] Pip install failed for ${runnerName}:`, e);
                throw e;
            }
        } else {
            console.warn(`[ModelManager] No requirements file found at ${reqSrc}`);
        }

        return { venvPath, pythonPath: pythonInVenv };
    }
}

export const modelDownloadService = new ModelDownloadService();
