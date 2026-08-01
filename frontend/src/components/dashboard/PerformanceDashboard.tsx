/**
 * Performance Dashboard Component
 * Real-time performance monitoring and optimization controls
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Cpu,
  Zap,
  Database,
  Network,
  Trash2,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { PerformanceService } from '@/services/performance.service';
import { usePerformanceOptimization } from '@/hooks/usePerformanceOptimization';

interface PerformanceDashboardProps {
  className?: string;
  showAdvanced?: boolean;
}

export const PerformanceDashboard = ({
  className = '',
  showAdvanced = false,
}: PerformanceDashboardProps) => {
  const { theme } = useThemeStore();
  const [metrics, setMetrics] = useState(PerformanceService.getInstance().getMetrics());
  const [cacheStats, setCacheStats] = useState<Record<string, any>>({});
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationHistory, setOptimizationHistory] = useState<Array<{
    timestamp: Date;
    action: string;
    impact: 'positive' | 'negative' | 'neutral';
  }>>([]);

  const performanceService = PerformanceService.getInstance();
  const { optimizeMemory, clearCache, getCacheStats } = usePerformanceOptimization();

  // Update metrics every second
  useEffect(() => {
    const interval = setInterval(() => {
      setMetrics(performanceService.getMetrics());
      updateCacheStats();
    }, 1000);

    return () => clearInterval(interval);
  }, [performanceService]);

  const updateCacheStats = useCallback(() => {
    const stats: Record<string, any> = {};
    const cacheNames = ['model-responses', 'file-processing', 'workflow-executions', 'values'];

    cacheNames.forEach(name => {
      stats[name] = getCacheStats(name);
    });

    setCacheStats(stats);
  }, [getCacheStats]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatPercentage = (value: number): string => {
    return `${(value * 100).toFixed(1)}%`;
  };

  const getPerformanceStatus = () => {
    const hitRate = metrics.cacheHits / (metrics.cacheHits + metrics.cacheMisses) || 0;
    const avgResponseTime = metrics.averageResponseTime;

    if (hitRate > 0.8 && avgResponseTime < 100) {
      return { status: 'excellent', color: 'text-green-500', icon: CheckCircle };
    } else if (hitRate > 0.6 && avgResponseTime < 200) {
      return { status: 'good', color: 'text-blue-500', icon: TrendingUp };
    } else if (hitRate > 0.4 && avgResponseTime < 500) {
      return { status: 'fair', color: 'text-yellow-500', icon: AlertTriangle };
    } else {
      return { status: 'poor', color: 'text-red-500', icon: TrendingDown };
    }
  };

  const handleOptimizeMemory = async () => {
    setIsOptimizing(true);
    try {
      optimizeMemory();
      addOptimizationHistory('Memory optimization', 'positive');
    } catch (error) {
      addOptimizationHistory('Memory optimization failed', 'negative');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleClearCache = (cacheName?: string) => {
    clearCache(cacheName);
    addOptimizationHistory(`Cleared ${cacheName || 'all caches'}`, 'neutral');
    updateCacheStats();
  };

  const addOptimizationHistory = (action: string, impact: 'positive' | 'negative' | 'neutral') => {
    setOptimizationHistory(prev => [
      { timestamp: new Date(), action, impact },
      ...prev.slice(0, 9) // Keep last 10 entries
    ]);
  };

  const performanceStatus = getPerformanceStatus();
  const StatusIcon = performanceStatus.icon;

  return (
    <div className={`${className} space-y-6`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className={`text-lg font-semibold ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Performance Dashboard
        </h3>

        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${theme === 'light' ? 'bg-gray-100' : 'bg-gray-800'
            }`}>
            <StatusIcon className={`w-4 h-4 ${performanceStatus.color}`} />
            <span className={`text-sm capitalize ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
              }`}>
              {performanceStatus.status}
            </span>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Cache Hit Rate */}
        <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
          }`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
              }`}>
              Cache Hit Rate
            </h4>
            <Database className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-blue-500">
            {formatPercentage(metrics.cacheHits / (metrics.cacheHits + metrics.cacheMisses) || 0)}
          </div>
          <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>
            {metrics.cacheHits} hits / {metrics.cacheHits + metrics.cacheMisses} total
          </div>
        </div>

        {/* Average Response Time */}
        <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
          }`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
              }`}>
              Avg Response Time
            </h4>
            <Activity className="w-4 h-4 text-green-500" />
          </div>
          <div className="text-2xl font-bold text-green-500">
            {metrics.averageResponseTime.toFixed(0)}ms
          </div>
          <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>
            Last updated: {metrics.lastUpdated.toLocaleTimeString()}
          </div>
        </div>

        {/* Memory Usage */}
        <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
          }`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
              }`}>
              Memory Usage
            </h4>
            <Cpu className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-purple-500">
            {formatBytes(metrics.memoryUsage)}
          </div>
          <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>
            Estimated cache size
          </div>
        </div>

        {/* Active Connections */}
        <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
          }`}>
          <div className="flex items-center justify-between mb-2">
            <h4 className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
              }`}>
              Active Connections
            </h4>
            <Network className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-bold text-orange-500">
            {metrics.activeConnections}
          </div>
          <div className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>
            Streaming sessions
          </div>
        </div>
      </div>

      {/* Cache Statistics */}
      <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
        }`}>
        <h4 className={`text-lg font-semibold mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Cache Statistics
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(cacheStats).map(([name, stats]) => (
            <div key={name} className={`p-3 rounded border ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-gray-700 border-white/10'
              }`}>
              <div className="flex items-center justify-between mb-2">
                <h5 className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                  }`}>
                  {name.replace('-', ' ').toUpperCase()}
                </h5>
                <button
                  onClick={() => handleClearCache(name)}
                  className={`p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 ${theme === 'light' ? 'text-red-600' : 'text-red-400'
                    }`}
                  title="Clear cache"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>
                    Size:
                  </span>
                  <span className={theme === 'light' ? 'text-gray-900' : 'text-white'}>
                    {stats.size}
                  </span>
                </div>

                <div className="flex justify-between text-xs">
                  <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>
                    Hit Rate:
                  </span>
                  <span className={theme === 'light' ? 'text-gray-900' : 'text-white'}>
                    {formatPercentage(stats.hitRate)}
                  </span>
                </div>

                <div className="flex justify-between text-xs">
                  <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>
                    Memory:
                  </span>
                  <span className={theme === 'light' ? 'text-gray-900' : 'text-white'}>
                    {formatBytes(stats.memoryUsage)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Optimization Controls */}
      <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
        }`}>
        <h4 className={`text-lg font-semibold mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Optimization Controls
        </h4>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleOptimizeMemory}
            disabled={isOptimizing}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${isOptimizing
              ? theme === 'light'
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : theme === 'light'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
          >
            {isOptimizing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            {isOptimizing ? 'Optimizing...' : 'Optimize Memory'}
          </button>

          <button
            onClick={() => handleClearCache()}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${theme === 'light'
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'bg-red-500 text-white hover:bg-red-600'
              }`}
          >
            <Trash2 className="w-4 h-4" />
            Clear All Caches
          </button>

          <button
            onClick={updateCacheStats}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${theme === 'light'
              ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
          >
            <RefreshCw className="w-4 h-4" />
            Refresh Stats
          </button>
        </div>
      </div>

      {/* Optimization History */}
      {showAdvanced && (
        <div className={`p-4 rounded-lg border ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-gray-800 border-white/10'
          }`}>
          <h4 className={`text-lg font-semibold mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            Optimization History
          </h4>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            <AnimatePresence>
              {optimizationHistory.map((entry, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={`flex items-center gap-3 p-2 rounded ${theme === 'light' ? 'bg-gray-50' : 'bg-gray-700'
                    }`}
                >
                  <div className={`w-2 h-2 rounded-full ${entry.impact === 'positive' ? 'bg-green-500' :
                    entry.impact === 'negative' ? 'bg-red-500' : 'bg-gray-500'
                    }`} />

                  <div className="flex-1">
                    <p className={`text-sm ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      {entry.action}
                    </p>
                    <p className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'
                      }`}>
                      {entry.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformanceDashboard;
