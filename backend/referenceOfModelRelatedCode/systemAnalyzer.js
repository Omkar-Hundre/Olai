/**
 * OLAI System Spec Analyzer
 * ==========================
 * Auto-detects hardware capabilities to determine which local AI models
 * the system can run. No user input needed.
 *
 * Detects: CPU, RAM, GPU (NVIDIA/AMD/Intel), VRAM, disk space, Python, CUDA, OS.
 *
 * Usage:
 *   const specs = await require('./systemAnalyzer').analyze();
 */
const os = require('os');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

class SystemAnalyzer {

    /**
     * Full system analysis — returns a structured spec object.
     * @returns {Promise<Object>} System specification
     */
    async analyze() {
        const spec = {
            os: this._getOS(),
            cpu: this._getCPU(),
            ram: this._getRAM(),
            gpu: this._getGPU(),
            disk: this._getDiskSpace(),
            python: this._getPython(),
            cuda: this._getCUDA(),
            capabilities: {},  // Filled after analysis
            timestamp: new Date().toISOString()
        };

        // Derive capabilities from raw specs
        spec.capabilities = this._deriveCapabilities(spec);

        return spec;
    }

    // ── OS ─────────────────────────────────────────────────────────────────────

    _getOS() {
        return {
            platform: os.platform(),       // 'win32', 'linux', 'darwin'
            arch: os.arch(),               // 'x64', 'arm64'
            release: os.release(),
            type: os.type()                // 'Windows_NT', 'Linux', 'Darwin'
        };
    }

    // ── CPU ────────────────────────────────────────────────────────────────────

    _getCPU() {
        const cpus = os.cpus();
        return {
            model: cpus[0]?.model || 'Unknown',
            cores: cpus.length,
            speed: cpus[0]?.speed || 0,    // MHz
            arch: os.arch()
        };
    }

    // ── RAM ────────────────────────────────────────────────────────────────────

    _getRAM() {
        const totalBytes = os.totalmem();
        const freeBytes = os.freemem();
        return {
            totalGB: Math.round(totalBytes / 1073741824 * 10) / 10,
            freeGB: Math.round(freeBytes / 1073741824 * 10) / 10,
            totalBytes,
            freeBytes
        };
    }

    // ── GPU ────────────────────────────────────────────────────────────────────

    _getGPU() {
        const result = {
            available: false,
            vendor: 'none',
            name: 'none',
            vramGB: 0,
            cudaAvailable: false,
            driverVersion: null
        };

        // Try NVIDIA first (nvidia-smi)
        try {
            const nvOut = execSync('nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader,nounits', {
                stdio: ['pipe', 'pipe', 'pipe'],
                timeout: 5000
            }).toString().trim();

            if (nvOut) {
                const parts = nvOut.split(',').map(s => s.trim());
                result.available = true;
                result.vendor = 'NVIDIA';
                result.name = parts[0] || 'Unknown NVIDIA GPU';
                result.vramGB = parts[1] ? Math.round(parseInt(parts[1]) / 1024 * 10) / 10 : 0;
                result.driverVersion = parts[2] || null;
                result.cudaAvailable = true;
            }
        } catch { }

        // Fallback: Windows WMIC
        if (!result.available && os.platform() === 'win32') {
            try {
                const wmicOut = execSync('wmic path win32_VideoController get Name,AdapterRAM /format:csv', {
                    stdio: ['pipe', 'pipe', 'pipe'],
                    timeout: 5000
                }).toString().trim();

                const lines = wmicOut.split('\n').filter(l => l.trim() && !l.startsWith('Node'));
                for (const line of lines) {
                    const cols = line.split(',');
                    const adapterRAM = parseInt(cols[1]) || 0;
                    const name = (cols[2] || '').trim();
                    if (name && !name.includes('Microsoft') && !name.includes('Basic')) {
                        result.available = true;
                        result.name = name;
                        result.vramGB = Math.round(adapterRAM / 1073741824 * 10) / 10;
                        if (name.toLowerCase().includes('nvidia')) result.vendor = 'NVIDIA';
                        else if (name.toLowerCase().includes('amd') || name.toLowerCase().includes('radeon')) result.vendor = 'AMD';
                        else if (name.toLowerCase().includes('intel')) result.vendor = 'Intel';
                        break;
                    }
                }
            } catch { }
        }

        return result;
    }

    _getDiskSpace() {
        const result = { freeGB: 0, totalGB: 0, drives: [], bestDrive: null };

        try {
            if (os.platform() === 'win32') {
                // Use PowerShell Get-Volume (wmic is deprecated on modern Windows)
                const psCmd = `powershell -NoProfile -Command "Get-Volume | Where-Object { $_.DriveLetter -ne $null -and $_.Size -gt 0 } | ForEach-Object { Write-Host ($_.DriveLetter + ',' + $_.SizeRemaining + ',' + $_.Size) }"`;
                const out = execSync(psCmd, {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 10000
                }).toString().trim();

                let maxFree = 0;
                for (const line of out.split('\n')) {
                    const parts = line.trim().split(',');
                    if (parts.length >= 3) {
                        const letter = parts[0];
                        const freeBytes = parseInt(parts[1]) || 0;
                        const totalBytes = parseInt(parts[2]) || 0;
                        const freeGB = Math.round(freeBytes / 1073741824 * 10) / 10;
                        const totalGB = Math.round(totalBytes / 1073741824 * 10) / 10;

                        result.drives.push({ letter: letter + ':', freeGB, totalGB });
                        result.freeGB += freeGB;
                        result.totalGB += totalGB;

                        if (freeGB > maxFree) {
                            maxFree = freeGB;
                            result.bestDrive = letter + ':';
                        }
                    }
                }
            } else {
                const out = execSync("df -BG / | tail -1 | awk '{print $2, $4}'", {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
                }).toString().trim();
                const [total, free] = out.split(/\s+/).map(s => parseInt(s));
                result.totalGB = total || 0;
                result.freeGB = free || 0;
                result.bestDrive = '/';
            }
        } catch (e) {
            console.warn('[SystemAnalyzer] Disk detection failed:', e.message);
        }

        return result;
    }

    // ── Python ─────────────────────────────────────────────────────────────────

    _getPython() {
        const result = { available: false, version: null, pip: false, venv: false };

        const pythonCmds = ['python', 'python3', 'py'];
        for (const cmd of pythonCmds) {
            try {
                const ver = execSync(`${cmd} --version`, {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
                }).toString().trim();
                result.available = true;
                result.version = ver.replace('Python ', '');
                result.command = cmd;
                break;
            } catch { }
        }

        if (result.available) {
            try {
                execSync(`${result.command} -m pip --version`, {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
                });
                result.pip = true;
            } catch { }

            try {
                execSync(`${result.command} -m venv --help`, {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
                });
                result.venv = true;
            } catch { }
        }

        return result;
    }

    // ── CUDA ───────────────────────────────────────────────────────────────────

    _getCUDA() {
        const result = { available: false, version: null, cudnnAvailable: false };

        try {
            const out = execSync('nvcc --version', {
                stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
            }).toString();
            const match = out.match(/release (\d+\.\d+)/);
            if (match) {
                result.available = true;
                result.version = match[1];
            }
        } catch { }

        // Check nvidia-smi for CUDA version as fallback
        if (!result.available) {
            try {
                const out = execSync('nvidia-smi', {
                    stdio: ['pipe', 'pipe', 'pipe'], timeout: 5000
                }).toString();
                const match = out.match(/CUDA Version:\s*(\d+\.\d+)/);
                if (match) {
                    result.available = true;
                    result.version = match[1];
                }
            } catch { }
        }

        return result;
    }

    // ── Capability Derivation ─────────────────────────────────────────────────

    /**
     * Given raw specs, determine what model sizes and modalities can run locally.
     */
    _deriveCapabilities(spec) {
        const caps = {
            // Model size tiers
            canRunSmallModels: false,      // <2B params (TinyLlama, phi-2, etc.)
            canRunMediumModels: false,     // 2-7B params (Llama 3.1 7B, Mistral 7B)
            canRunLargeModels: false,      // 7-13B params (Llama 13B, CodeLlama 13B)
            canRunXLModels: false,         // 13B+ params (Llama 70B quantized)

            // Modality support
            textGeneration: false,         // Text-in → Text-out
            imageGeneration: false,        // Text → Image (Stable Diffusion)
            audioTranscription: false,     // Audio → Text (Whisper)
            textToSpeech: false,           // Text → Audio (TTS)
            imageClassification: false,    // Image → Labels
            objectDetection: false,        // Image → Bounding boxes

            // Execution preferences
            preferredBackend: 'cpu',       // 'cpu', 'cuda', 'rocm', 'mps'
            quantizationSupport: [],       // ['gguf', 'gptq', 'awq']
            maxModelSizeGB: 0,             // Estimated max model file size
            recommendedPrecision: 'fp32',  // 'fp32', 'fp16', 'int8', 'int4'

            // Summary
            tier: 'minimal',              // 'minimal', 'basic', 'standard', 'advanced', 'workstation'
            summary: ''
        };

        const ramGB = spec.ram.totalGB;
        const vramGB = spec.gpu.vramGB;
        const hasGPU = spec.gpu.available;
        const hasCUDA = spec.cuda.available || spec.gpu.cudaAvailable;
        const diskFreeGB = spec.disk.freeGB;

        // Backend preference
        if (hasCUDA) caps.preferredBackend = 'cuda';
        else if (spec.gpu.vendor === 'AMD') caps.preferredBackend = 'rocm';
        else if (spec.os.platform === 'darwin') caps.preferredBackend = 'mps';

        // Model size tiers — based on RAM + VRAM
        const effectiveMemory = hasGPU ? vramGB : ramGB * 0.5; // CPU inference uses ~50% of RAM

        if (effectiveMemory >= 2) caps.canRunSmallModels = true;
        if (effectiveMemory >= 6) caps.canRunMediumModels = true;
        if (effectiveMemory >= 10) caps.canRunLargeModels = true;
        if (effectiveMemory >= 24) caps.canRunXLModels = true;

        // Quantization format support
        caps.quantizationSupport.push('gguf');  // Always available (llama.cpp/CPU)
        if (hasCUDA && vramGB >= 4) {
            caps.quantizationSupport.push('gptq', 'awq');
        }

        // Recommended precision
        if (hasCUDA && vramGB >= 8) caps.recommendedPrecision = 'fp16';
        else if (hasCUDA) caps.recommendedPrecision = 'int8';
        else if (ramGB >= 16) caps.recommendedPrecision = 'int8';
        else caps.recommendedPrecision = 'int4';

        // Max model file size (leave 10GB free for OS)
        caps.maxModelSizeGB = Math.max(0, Math.min(diskFreeGB - 10, effectiveMemory * 1.2));

        // Modality support
        caps.textGeneration = caps.canRunSmallModels;
        caps.audioTranscription = ramGB >= 4;  // Whisper tiny/base needs ~2GB
        caps.textToSpeech = ramGB >= 4;
        caps.imageClassification = ramGB >= 4;
        caps.objectDetection = ramGB >= 6;
        caps.imageGeneration = hasCUDA && vramGB >= 6;  // SD needs minimum 6GB VRAM

        // Overall tier
        if (hasCUDA && vramGB >= 16 && ramGB >= 32) caps.tier = 'workstation';
        else if (hasCUDA && vramGB >= 8 && ramGB >= 16) caps.tier = 'advanced';
        else if (hasCUDA && vramGB >= 4 && ramGB >= 8) caps.tier = 'standard';
        else if (ramGB >= 8) caps.tier = 'basic';
        else caps.tier = 'minimal';

        // Summary
        caps.summary = this._buildSummary(spec, caps);

        return caps;
    }

    _buildSummary(spec, caps) {
        const lines = [];
        lines.push(`System Tier: ${caps.tier.toUpperCase()}`);
        lines.push(`CPU: ${spec.cpu.model} (${spec.cpu.cores} cores)`);
        lines.push(`RAM: ${spec.ram.totalGB}GB (${spec.ram.freeGB}GB free)`);

        if (spec.gpu.available) {
            lines.push(`GPU: ${spec.gpu.name} (${spec.gpu.vramGB}GB VRAM)`);
            if (spec.cuda.available) lines.push(`CUDA: v${spec.cuda.version}`);
        } else {
            lines.push('GPU: None detected — CPU-only inference');
        }

        lines.push(`Disk: ${spec.disk.freeGB}GB free`);
        lines.push(`Python: ${spec.python.available ? spec.python.version : 'NOT INSTALLED'}`);
        lines.push(`Max model size: ~${Math.round(caps.maxModelSizeGB)}GB`);
        lines.push(`Preferred precision: ${caps.recommendedPrecision}`);
        lines.push(`Backend: ${caps.preferredBackend}`);

        return lines.join('\n');
    }

    /**
     * Get a condensed JSON-friendly spec for feeding into AI prompts.
     */
    async getSpecForPrompt() {
        const spec = await this.analyze();
        return {
            tier: spec.capabilities.tier,
            gpu: spec.gpu.available ? `${spec.gpu.name} (${spec.gpu.vramGB}GB)` : 'None',
            ram: `${spec.ram.totalGB}GB`,
            cuda: spec.cuda.available ? `v${spec.cuda.version}` : 'No',
            python: spec.python.available ? spec.python.version : 'No',
            diskFree: `${spec.disk.freeGB}GB`,
            canRunSmall: spec.capabilities.canRunSmallModels,
            canRunMedium: spec.capabilities.canRunMediumModels,
            canRunLarge: spec.capabilities.canRunLargeModels,
            canRunXL: spec.capabilities.canRunXLModels,
            imageGen: spec.capabilities.imageGeneration,
            audioTranscription: spec.capabilities.audioTranscription,
            textToSpeech: spec.capabilities.textToSpeech,
            preferredBackend: spec.capabilities.preferredBackend,
            precision: spec.capabilities.recommendedPrecision,
            quantization: spec.capabilities.quantizationSupport,
            maxModelGB: Math.round(spec.capabilities.maxModelSizeGB)
        };
    }
}

module.exports = new SystemAnalyzer();
