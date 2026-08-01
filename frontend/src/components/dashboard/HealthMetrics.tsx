import { motion } from 'framer-motion';
import { useThemeStore } from '@/store/themeStore';

interface HealthMetricsProps {
  metrics: any;
  systemInfo?: any;
}

export const HealthMetrics = ({ metrics, systemInfo }: HealthMetricsProps) => {
  const { theme } = useThemeStore();
  if (!metrics) return null;

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Format percentage to 2 decimal places
  const formatPercentage = (value: number) => {
    return value > 0 ? value.toFixed(2) : '0';
  };

  // Use real system data if available
  const systemSpecs = systemInfo ? {
    cpu: systemInfo.cpu?.model || 'Unknown CPU',
    cpuCores: systemInfo.cpu?.cores || 0,
    cpuUsage: formatPercentage(systemInfo.cpu?.usage || 0),
    ram: systemInfo.memory?.total > 0 ? formatBytes(systemInfo.memory.total) : 'Unknown',
    ramAvailable: systemInfo.memory?.free > 0 ? formatBytes(systemInfo.memory.free) : 'Unknown',
    ramUsage: formatPercentage(systemInfo.memory?.usage || 0),
    storage: systemInfo.storage?.total > 0 ? formatBytes(systemInfo.storage.total) : 'Error',
    storageAvailable: systemInfo.storage?.free > 0 ? formatBytes(systemInfo.storage.free) : 'Error',
    storageUsage: systemInfo.storage?.total > 0 ? formatPercentage(systemInfo.storage?.usage || 0) : 'N/A',
    gpu: systemInfo.gpu?.model || 'No GPU',
    gpuMemory: systemInfo.gpu?.memory > 0 ? formatBytes(systemInfo.gpu.memory) : 'N/A',
    gpuUsage: systemInfo.gpu?.usage > 0 ? formatPercentage(systemInfo.gpu?.usage) : 'N/A',
    cudaAvailable: systemInfo.gpu?.model?.includes('NVIDIA') || false,
    cudaVersion: 'N/A', // This would need to be detected separately
    os: systemInfo.os?.name || 'Unknown OS',
    osVersion: systemInfo.os?.version || 'Unknown',
  } : {
    // Show loading for all values when no system info is available
    cpu: 'Loading...',
    cpuCores: 0,
    cpuUsage: '0',
    ram: 'Loading...',
    ramAvailable: 'Loading...',
    ramUsage: '0',
    storage: 'Loading...',
    storageAvailable: 'Loading...',
    storageUsage: '0',
    gpu: 'Loading...',
    gpuMemory: 'Loading...',
    gpuUsage: '0',
    cudaAvailable: false,
    cudaVersion: 'N/A',
    os: 'Loading...',
    osVersion: 'Loading...',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="glass-effect rounded-lg p-3"
    >
      <h3 className={`text-xs font-semibold mb-2 space-grotesk uppercase tracking-wider ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
        System Resources
      </h3>

      <div className="grid grid-cols-3 gap-1.5">
        {/* CPU */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>CPU</p>
          <p className={`text-sm font-bold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>{systemSpecs.cpuUsage}%</p>
          <p className={`text-[9px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>{systemSpecs.cpuCores}C</p>
        </motion.div>

        {/* RAM */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>RAM</p>
          <p className={`text-sm font-bold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>{systemSpecs.ramUsage}%</p>
          <p className={`text-[9px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>{systemSpecs.ram}</p>
        </motion.div>

        {/* GPU */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>GPU</p>
          <p className={`text-sm font-bold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>{systemSpecs.gpuUsage}%</p>
          <p className={`text-[9px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>{systemSpecs.gpuMemory}</p>
        </motion.div>

        {/* Storage */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>Storage</p>
          <p className={`text-sm font-bold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>{systemSpecs.storageUsage}%</p>
          <p className={`text-[9px] space-grotesk truncate ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>{systemSpecs.storageAvailable}</p>
        </motion.div>

        {/* CUDA */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.25 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>CUDA</p>
          <p className={`text-sm font-bold space-grotesk ${systemSpecs.cudaAvailable ? 'text-green-400' : 'text-red-400'}`}>
            {systemSpecs.cudaAvailable ? 'Yes' : 'No'}
          </p>
          <p className={`text-[9px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>
            {systemSpecs.cudaAvailable ? `v${systemSpecs.cudaVersion}` : 'N/A'}
          </p>
        </motion.div>

        {/* OS */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className={`rounded p-1.5 ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'}`}
        >
          <p className={`text-[9px] space-grotesk uppercase tracking-wide mb-0.5 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>OS</p>
          <p className={`text-sm font-bold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
            {systemSpecs.os.includes('Windows') ? 'Win' : systemSpecs.os}
          </p>
          <p className={`text-[9px] space-grotesk truncate ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>
            {systemSpecs.osVersion}
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
};

