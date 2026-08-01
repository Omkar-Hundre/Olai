import { PrismaClient } from '@prisma/client';
import * as os from 'os';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';

const execAsync = promisify(exec);
const prisma = new PrismaClient();

export interface SystemCapabilities {
  canRunSmallModels: boolean;
  canRunMediumModels: boolean;
  canRunLargeModels: boolean;
  canRunXLModels: boolean;
  textGeneration: boolean;
  imageGeneration: boolean;
  audioTranscription: boolean;
  textToSpeech: boolean;
  imageClassification: boolean;
  objectDetection: boolean;
  preferredBackend: string;
  quantizationSupport: string[];
  maxModelSizeGB: number;
  recommendedPrecision: string;
  tier: string;
  summary: string;
}

export interface SystemInfo {
  id?: string;
  userId?: string;
  platform: string;
  arch: string;
  hostname: string;
  uptime: number;
  cpu: {
    model: string;
    cores: number;
    speed: number;
    usage: number;
  };
  memory: {
    total: number;
    free: number;
    used: number;
    usage: number;
  };
  storage: {
    total: number;
    free: number;
    used: number;
    usage: number;
  };
  gpu?: {
    model: string;
    memory: number;
    usage: number;
    vendor?: string;
    cudaAvailable?: boolean;
    driverVersion?: string | null;
  };
  network: {
    interfaces: Array<{
      name: string;
      address: string;
      type: string;
    }>;
  };
  os: {
    name: string;
    version: string;
    build: string;
  };
  node: {
    version: string;
    platform: string;
  };
  python?: {
    available: boolean;
    version: string | null;
    command?: string;
    pip?: boolean;
    venv?: boolean;
  };
  cuda?: {
    available: boolean;
    version: string | null;
  };
  capabilities?: SystemCapabilities;
  timestamp: string;
}

class SystemService {
  async getLatestSystemInfo(userId: string): Promise<SystemInfo | null> {
    try {
      const systemInfo = await prisma.systemInfo.findFirst({
        where: { userId },
        orderBy: { timestamp: 'desc' },
      });

      if (!systemInfo) return null;

      const mappedInfo = this.mapPrismaToSystemInfo(systemInfo);

      // Attempt to dynamically re-evaluate python/cuda/capabilities if possible
      try {
        mappedInfo.python = await this.getPythonInfo();
        mappedInfo.cuda = await this.getCudaInfo();
        mappedInfo.capabilities = this.deriveCapabilities(mappedInfo);
      } catch (e) { /* ignore */ }

      return mappedInfo;
    } catch (error) {
      console.error('Failed to get latest system info:', error);
      throw error;
    }
  }

  async saveSystemInfo(systemInfoData: SystemInfo): Promise<SystemInfo> {
    try {
      const userId = systemInfoData.userId!;

      const latestSystemInfo = await prisma.systemInfo.findFirst({
        where: { userId },
        orderBy: { timestamp: 'desc' },
      });

      const systemInfoDataToSave = {
        userId,
        platform: systemInfoData.platform,
        arch: systemInfoData.arch,
        hostname: systemInfoData.hostname,
        uptime: systemInfoData.uptime,
        cpuModel: systemInfoData.cpu.model,
        cpuCores: systemInfoData.cpu.cores,
        cpuSpeed: systemInfoData.cpu.speed,
        cpuUsage: systemInfoData.cpu.usage,
        memoryTotal: BigInt(systemInfoData.memory.total),
        memoryFree: BigInt(systemInfoData.memory.free),
        memoryUsed: BigInt(systemInfoData.memory.used),
        memoryUsage: systemInfoData.memory.usage,
        storageTotal: BigInt(systemInfoData.storage.total),
        storageFree: BigInt(systemInfoData.storage.free),
        storageUsed: BigInt(systemInfoData.storage.used),
        storageUsage: systemInfoData.storage.usage,
        gpuModel: systemInfoData.gpu?.model,
        gpuMemory: systemInfoData.gpu?.memory ? BigInt(systemInfoData.gpu.memory) : null,
        gpuUsage: systemInfoData.gpu?.usage,
        networkInterfaces: JSON.stringify(systemInfoData.network.interfaces),
        osName: systemInfoData.os.name,
        osVersion: systemInfoData.os.version,
        osBuild: systemInfoData.os.build,
        nodeVersion: systemInfoData.node.version,
        nodePlatform: systemInfoData.node.platform,
        timestamp: new Date(systemInfoData.timestamp),
      };

      let systemInfo;
      if (latestSystemInfo) {
        systemInfo = await prisma.systemInfo.update({
          where: { id: latestSystemInfo.id },
          data: systemInfoDataToSave,
        });
      } else {
        systemInfo = await prisma.systemInfo.create({
          data: systemInfoDataToSave,
        });
      }

      const mappedInfo = this.mapPrismaToSystemInfo(systemInfo);
      mappedInfo.python = systemInfoData.python;
      mappedInfo.cuda = systemInfoData.cuda;
      mappedInfo.capabilities = systemInfoData.capabilities;

      return mappedInfo;
    } catch (error) {
      console.error('Failed to save system info:', error);
      throw error;
    }
  }

  async updateSystemInfo(id: string, updateData: Partial<SystemInfo>, userId: string): Promise<SystemInfo> {
    try {
      const systemInfo = await prisma.systemInfo.update({
        where: { id, userId },
        data: {
          ...(updateData.platform && { platform: updateData.platform }),
          ...(updateData.arch && { arch: updateData.arch }),
          ...(updateData.hostname && { hostname: updateData.hostname }),
          ...(updateData.uptime && { uptime: updateData.uptime }),
          ...(updateData.cpu && {
            cpuModel: updateData.cpu.model,
            cpuCores: updateData.cpu.cores,
            cpuSpeed: updateData.cpu.speed,
            cpuUsage: updateData.cpu.usage,
          }),
          ...(updateData.memory && {
            memoryTotal: updateData.memory.total,
            memoryFree: updateData.memory.free,
            memoryUsed: updateData.memory.used,
            memoryUsage: updateData.memory.usage,
          }),
          ...(updateData.storage && {
            storageTotal: updateData.storage.total,
            storageFree: updateData.storage.free,
            storageUsed: updateData.storage.used,
            storageUsage: updateData.storage.usage,
          }),
          ...(updateData.gpu && {
            gpuModel: updateData.gpu.model,
            gpuMemory: updateData.gpu.memory,
            gpuUsage: updateData.gpu.usage,
          }),
          ...(updateData.network && {
            networkInterfaces: JSON.stringify(updateData.network.interfaces),
          }),
          ...(updateData.os && {
            osName: updateData.os.name,
            osVersion: updateData.os.version,
            osBuild: updateData.os.build,
          }),
          ...(updateData.node && {
            nodeVersion: updateData.node.version,
            nodePlatform: updateData.node.platform,
          }),
          timestamp: new Date(),
        },
      });

      return this.mapPrismaToSystemInfo(systemInfo);
    } catch (error) {
      console.error('Failed to update system info:', error);
      throw error;
    }
  }

  async deleteSystemInfo(id: string, userId: string): Promise<void> {
    try {
      await prisma.systemInfo.delete({
        where: { id, userId },
      });
    } catch (error) {
      console.error('Failed to delete system info:', error);
      throw error;
    }
  }

  async getSystemHistory(userId: string, limit: number = 10): Promise<SystemInfo[]> {
    try {
      const systemInfos = await prisma.systemInfo.findMany({
        where: { userId },
        orderBy: { timestamp: 'desc' },
        take: limit,
      });

      return systemInfos.map(info => this.mapPrismaToSystemInfo(info));
    } catch (error) {
      console.error('Failed to get system history:', error);
      throw error;
    }
  }

  async collectSystemInfo(): Promise<SystemInfo> {
    try {
      const platform = os.platform();
      const arch = os.arch();
      const hostname = os.hostname();
      const uptime = os.uptime() * 1000;

      const cpus = os.cpus();
      const cpuModel = cpus[0]?.model || 'Unknown';
      const cpuCores = cpus.length;
      const cpuSpeed = cpus[0]?.speed || 0;
      const cpuUsage = await this.getCpuUsage();

      const totalMemory = os.totalmem();
      const freeMemory = os.freemem();
      const usedMemory = totalMemory - freeMemory;
      const memoryUsage = (usedMemory / totalMemory) * 100;

      let storageInfo = { total: 0, free: 0, used: 0, usage: 0 };
      try { storageInfo = await this.getStorageInfo(); } catch (e) { console.error('Storage info failed:', e); }

      let gpuInfo;
      try { gpuInfo = await this.getGpuInfo(); } catch (e) { console.error('GPU info failed:', e); }

      const networkInterfaces = this.getNetworkInterfaces();
      const osInfo = this.getOsInfo();
      const pythonInfo = await this.getPythonInfo();
      const cudaInfo = await this.getCudaInfo();

      const nodeInfo = {
        version: process.version,
        platform: process.platform,
      };

      const spec: SystemInfo = {
        platform, arch, hostname, uptime,
        cpu: { model: cpuModel, cores: cpuCores, speed: cpuSpeed, usage: cpuUsage },
        memory: { total: totalMemory, free: freeMemory, used: usedMemory, usage: memoryUsage },
        storage: storageInfo,
        gpu: gpuInfo,
        network: { interfaces: networkInterfaces },
        os: osInfo,
        node: nodeInfo,
        python: pythonInfo,
        cuda: cudaInfo,
        timestamp: new Date().toISOString(),
      };

      spec.capabilities = this.deriveCapabilities(spec);

      return spec;
    } catch (error) {
      console.error('Failed to collect system info:', error);
      throw error;
    }
  }

  deriveCapabilities(spec: SystemInfo): SystemCapabilities {
    const caps: SystemCapabilities = {
      canRunSmallModels: false,
      canRunMediumModels: false,
      canRunLargeModels: false,
      canRunXLModels: false,
      textGeneration: false,
      imageGeneration: false,
      audioTranscription: false,
      textToSpeech: false,
      imageClassification: false,
      objectDetection: false,
      preferredBackend: 'cpu',
      quantizationSupport: [],
      maxModelSizeGB: 0,
      recommendedPrecision: 'fp32',
      tier: 'minimal',
      summary: ''
    };

    const ramGB = spec.memory.total / 1073741824;
    const vramGB = (spec.gpu?.memory || 0) / 1073741824;
    const hasGPU = !!spec.gpu;
    const hasCUDA = !!(spec.cuda?.available || spec.gpu?.cudaAvailable);
    const diskFreeGB = spec.storage.free / 1073741824;

    if (hasCUDA) caps.preferredBackend = 'cuda';
    else if (spec.gpu?.vendor === 'AMD') caps.preferredBackend = 'rocm';
    else if (spec.os.name === 'macOS') caps.preferredBackend = 'mps';

    const effectiveMemory = hasGPU && vramGB > 0 ? vramGB : ramGB * 0.5;

    if (effectiveMemory >= 2) caps.canRunSmallModels = true;
    if (effectiveMemory >= 6) caps.canRunMediumModels = true;
    if (effectiveMemory >= 10) caps.canRunLargeModels = true;
    if (effectiveMemory >= 24) caps.canRunXLModels = true;

    caps.quantizationSupport.push('gguf');
    if (hasCUDA && vramGB >= 4) caps.quantizationSupport.push('gptq', 'awq');

    if (hasCUDA && vramGB >= 8) caps.recommendedPrecision = 'fp16';
    else if (hasCUDA || ramGB >= 16) caps.recommendedPrecision = 'int8';
    else caps.recommendedPrecision = 'int4';

    caps.maxModelSizeGB = Math.max(0, Math.min(diskFreeGB - 10, effectiveMemory * 1.2));

    caps.textGeneration = caps.canRunSmallModels;
    caps.audioTranscription = ramGB >= 4;
    caps.textToSpeech = ramGB >= 4;
    caps.imageClassification = ramGB >= 4;
    caps.objectDetection = ramGB >= 6;
    caps.imageGeneration = hasCUDA && vramGB >= 6;

    if (hasCUDA && vramGB >= 16 && ramGB >= 32) caps.tier = 'workstation';
    else if (hasCUDA && vramGB >= 8 && ramGB >= 16) caps.tier = 'advanced';
    else if (hasCUDA && vramGB >= 4 && ramGB >= 8) caps.tier = 'standard';
    else if (ramGB >= 8) caps.tier = 'basic';
    else caps.tier = 'minimal';

    caps.summary = this.buildSummary(spec, caps);
    return caps;
  }

  private buildSummary(spec: SystemInfo, caps: SystemCapabilities): string {
    const lines = [];
    lines.push(`System Tier: ${caps.tier.toUpperCase()}`);
    lines.push(`CPU: ${spec.cpu.model} (${spec.cpu.cores} cores)`);
    lines.push(`RAM: ${(spec.memory.total / 1073741824).toFixed(1)}GB free`);

    if (spec.gpu) {
      lines.push(`GPU: ${spec.gpu.model || 'Unknown'} (${((spec.gpu.memory || 0) / 1073741824).toFixed(1)}GB VRAM)`);
      if (spec.cuda?.available) lines.push(`CUDA: v${spec.cuda.version}`);
    } else {
      lines.push('GPU: None detected — CPU-only inference');
    }

    lines.push(`Disk: ${(spec.storage.free / 1073741824).toFixed(1)}GB free`);
    lines.push(`Python: ${spec.python?.available ? spec.python.version : 'NOT INSTALLED'}`);
    lines.push(`Backend: ${caps.preferredBackend}`);
    return lines.join('\n');
  }

  private async getCpuUsage(): Promise<number> {
    try {
      if (process.platform === 'win32') {
        try {
          const { stdout } = await execAsync('powershell "Get-WmiObject -Class Win32_Processor | Select-Object -ExpandProperty LoadPercentage"');
          return Math.min(parseInt(stdout.trim()) || 0, 100);
        } catch (e) { return 0; }
      } else {
        try {
          const { stdout } = await execAsync("top -bn1 | grep 'Cpu(s)' | awk '{print $2}' | awk -F'%' '{print $1}'");
          return Math.min(parseFloat(stdout.trim()) || 0, 100);
        } catch (e) { return 0; }
      }
    } catch { return 0; }
  }

  private async getStorageInfo(): Promise<{ total: number; free: number; used: number; usage: number }> {
    try {
      if (process.platform === 'win32') {
        const psCmd = `powershell -NoProfile -Command "Get-Volume | Where-Object { $_.DriveLetter -ne $null -and $_.Size -gt 0 } | ForEach-Object { Write-Host ($_.SizeRemaining.ToString() + ',' + $_.Size.ToString()) }"`;
        const { stdout } = await execAsync(psCmd);
        const drives = stdout.trim().split('\n');
        let total = 0; let free = 0;
        for (let drive of drives) {
          const parts = drive.split(',');
          if (parts.length >= 2) {
            free += parseInt(parts[0]) || 0;
            total += parseInt(parts[1]) || 0;
          }
        }
        if (total > 0) {
          return { total, free, used: total - free, usage: ((total - free) / total) * 100 };
        }
      } else {
        const { stdout } = await execAsync('df -BG / | tail -1 | awk \'{print $2, $4}\'');
        const [tStr, fStr] = stdout.split(/\s+/);
        const total = (parseInt(tStr) || 0) * 1073741824;
        const free = (parseInt(fStr) || 0) * 1073741824;
        if (total > 0) {
          return { total, free, used: total - free, usage: ((total - free) / total) * 100 };
        }
      }
    } catch (e) { console.warn('Storage Check Failed:', e); }
    return { total: 0, free: 0, used: 0, usage: 0 };
  }

  private async getGpuInfo(): Promise<any> {
    let result = { model: 'Unknown', memory: 0, usage: 0, vendor: 'Unknown', cudaAvailable: false, driverVersion: null as string | null };
    try {
      const { stdout } = await execAsync('nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader,nounits', { timeout: 3000 });
      if (stdout) {
        const parts = stdout.split(',').map(s => s.trim());
        result.vendor = 'NVIDIA';
        result.model = parts[0] || 'Unknown NVIDIA GPU';
        result.memory = parts[1] ? parseInt(parts[1]) * 1048576 : 0; // MB to Bytes
        result.driverVersion = parts[2] || null;
        result.cudaAvailable = true;
        return result;
      }
    } catch (e) { /* ignore */ }

    if (process.platform === 'win32') {
      try {
        const wmicOut = await execAsync('wmic path win32_VideoController get Name,AdapterRAM /format:csv', { timeout: 3000 });
        const lines = wmicOut.stdout.trim().split('\n').filter(l => l.trim() && !l.startsWith('Node'));
        for (const line of lines) {
          const cols = line.split(',');
          if (cols.length >= 3) {
            const name = (cols[2] || '').trim();
            if (name && !name.includes('Microsoft') && !name.includes('Basic')) {
              result.model = name;
              result.memory = parseInt(cols[1]) || 0;
              if (name.toLowerCase().includes('nvidia')) result.vendor = 'NVIDIA';
              else if (name.toLowerCase().includes('amd') || name.toLowerCase().includes('radeon')) result.vendor = 'AMD';
              else if (name.toLowerCase().includes('intel')) result.vendor = 'Intel';
              return result;
            }
          }
        }
      } catch (e) { /* ignore */ }
    }
    return undefined;
  }

  private async getPythonInfo() {
    const result = { available: false, version: null as string | null, command: 'python', pip: false, venv: false };
    const pythonCmds = ['python', 'python3', 'py'];
    for (const cmd of pythonCmds) {
      try {
        const { stdout } = await execAsync(`${cmd} --version`, { timeout: 3000 });
        result.available = true;
        result.version = stdout.trim().replace('Python ', '');
        result.command = cmd;
        break;
      } catch { }
    }

    if (result.available) {
      try {
        await execAsync(`${result.command} -m pip --version`, { timeout: 3000 });
        result.pip = true;
      } catch { }
      try {
        await execAsync(`${result.command} -m venv --help`, { timeout: 3000 });
        result.venv = true;
      } catch { }
    }
    return result;
  }

  private async getCudaInfo() {
    const result = { available: false, version: null as string | null };
    try {
      const { stdout } = await execAsync('nvcc --version', { timeout: 3000 });
      const match = stdout.match(/release (\d+\.\d+)/);
      if (match) {
        result.available = true;
        result.version = match[1];
        return result;
      }
    } catch { }

    try {
      const { stdout } = await execAsync('nvidia-smi', { timeout: 3000 });
      const match = stdout.match(/CUDA Version:\s*(\d+\.\d+)/);
      if (match) {
        result.available = true;
        result.version = match[1];
      }
    } catch { }

    return result;
  }

  private getNetworkInterfaces(): Array<{ name: string; address: string; type: string }> {
    try {
      const interfaces = os.networkInterfaces();
      const result: Array<{ name: string; address: string; type: string }> = [];
      for (const [name, addresses] of Object.entries(interfaces)) {
        if (addresses) {
          for (const address of addresses) {
            if (!address.internal) result.push({ name, address: address.address, type: address.family });
          }
        }
      }
      return result;
    } catch { return []; }
  }

  private getOsInfo(): { name: string; version: string; build: string } {
    try {
      const platform = os.platform();
      let name = 'Unknown';
      switch (platform) {
        case 'win32': name = 'Windows'; break;
        case 'darwin': name = 'macOS'; break;
        case 'linux': name = 'Linux'; break;
        default: name = platform;
      }
      return { name, version: os.release(), build: 'Unknown' };
    } catch { return { name: 'Unknown', version: 'Unknown', build: 'Unknown' }; }
  }

  private mapPrismaToSystemInfo(prismaInfo: any): SystemInfo {
    return {
      id: prismaInfo.id,
      userId: prismaInfo.userId,
      platform: prismaInfo.platform,
      arch: prismaInfo.arch,
      hostname: prismaInfo.hostname,
      uptime: prismaInfo.uptime,
      cpu: {
        model: prismaInfo.cpuModel,
        cores: prismaInfo.cpuCores,
        speed: prismaInfo.cpuSpeed,
        usage: prismaInfo.cpuUsage,
      },
      memory: {
        total: Number(prismaInfo.memoryTotal),
        free: Number(prismaInfo.memoryFree),
        used: Number(prismaInfo.memoryUsed),
        usage: prismaInfo.memoryUsage,
      },
      storage: {
        total: Number(prismaInfo.storageTotal),
        free: Number(prismaInfo.storageFree),
        used: Number(prismaInfo.storageUsed),
        usage: prismaInfo.storageUsage,
      },
      gpu: prismaInfo.gpuModel ? {
        model: prismaInfo.gpuModel,
        memory: Number(prismaInfo.gpuMemory || 0),
        usage: prismaInfo.gpuUsage || 0,
      } : undefined,
      network: {
        interfaces: JSON.parse(prismaInfo.networkInterfaces || '[]'),
      },
      os: {
        name: prismaInfo.osName,
        version: prismaInfo.osVersion,
        build: prismaInfo.osBuild,
      },
      node: {
        version: prismaInfo.nodeVersion,
        platform: prismaInfo.nodePlatform,
      },
      timestamp: prismaInfo.timestamp.toISOString(),
    };
  }
}

export const systemService = new SystemService();
