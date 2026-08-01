import { useState } from 'react';
import { Command, Circle, FileText, ToggleLeft, ToggleRight } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';

interface StatusBarProps {
  status: any;
}

export const StatusBar = ({ status }: StatusBarProps) => {
  const { theme } = useThemeStore();
  const [autoUpdate, setAutoUpdate] = useState(status?.autoUpdate || true);

  if (!status) return null;

  const getStatusColor = (statusValue: string) => {
    switch (statusValue) {
      case 'online':
        return 'text-green-400';
      case 'offline':
        return 'text-red-400';
      default:
        return 'text-yellow-400';
    }
  };

  return (
    <div className={`h-8 border-t backdrop-blur-md flex items-center justify-between px-6 text-xs space-grotesk transition-all duration-600 ease-in-out ${
      theme === 'light' 
        ? 'border-gray-200 bg-white/80' 
        : 'border-white/20 bg-[#0a0c10]/95'
    }`}>
      {/* Left Side - Ctrl+K */}
      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-1 px-2 py-0.5 border rounded ${
          theme === 'light' 
            ? 'bg-gray-200 border-gray-300' 
            : 'bg-white/5 border-white/10'
        }`}>
          <Command size={10} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
          <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>K</span>
        </div>
        <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-500'}>Quick Actions</span>
      </div>

      {/* Right Side - System Info */}
      <div className="flex items-center gap-4">
        {/* System Status */}
        <div className="flex items-center gap-1.5">
          <Circle size={8} className={`${getStatusColor(status.status)} fill-current`} />
          <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>
            {status.status === 'online' ? 'Online' : 'Offline'}
          </span>
        </div>

        {/* Auto Update Toggle */}
        <button
          onClick={() => setAutoUpdate(!autoUpdate)}
          className={`flex items-center gap-1.5 transition-colors ${
            theme === 'light' ? 'hover:text-gray-900' : 'hover:text-white'
          }`}
        >
          {autoUpdate ? (
            <ToggleRight size={16} className="text-green-400" />
          ) : (
            <ToggleLeft size={16} className={theme === 'light' ? 'text-gray-500' : 'text-gray-600'} />
          )}
          <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>Auto Update</span>
        </button>

        {/* Version */}
        <div className="flex items-center gap-1.5">
          <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-500'}>v{status.version}</span>
        </div>

        {/* View Logs */}
        <button className={`flex items-center gap-1.5 transition-colors ${
          theme === 'light' ? 'hover:text-gray-900' : 'hover:text-white'
        }`}>
          <FileText size={12} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
          <span className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'}>View Logs</span>
        </button>
      </div>
    </div>
  );
};

