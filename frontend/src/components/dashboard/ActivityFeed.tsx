import { motion } from 'framer-motion';
import { Bell, CheckCircle, AlertTriangle, Info, Zap, ChevronRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useThemeStore } from '@/store/themeStore';

interface ActivityFeedProps {
  activities: any[];
}

export const ActivityFeed = ({ activities }: ActivityFeedProps) => {
  const { theme } = useThemeStore();
  if (!activities) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return CheckCircle;
      case 'error':
        return AlertTriangle;
      case 'optimization':
        return Zap;
      default:
        return Info;
    }
  };

  const getIconColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'text-green-400';
      case 'error':
        return 'text-red-400';
      case 'optimization':
        return 'text-yellow-400';
      default:
        return 'text-blue-400';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="glass-effect rounded-lg p-3 h-full flex flex-col"
    >
      <div className="flex items-center justify-between mb-2.5">
        <h3 className={`text-sm font-semibold space-grotesk flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
          <Bell size={14} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
          Activity
        </h3>
        <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'}`}>{activities.length} updates</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {activities.map((activity, index) => {
          const Icon = getIcon(activity.type);
          const iconColor = getIconColor(activity.type);

          return (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.03 }}
              className={`rounded-lg p-2.5 transition-colors cursor-pointer group ${theme === 'light' ? 'bg-gray-100 hover:bg-gray-200' : 'bg-white/5 hover:bg-white/8'
                }`}
            >
              <div className="flex gap-2">
                <Icon size={14} className={`${iconColor} flex-shrink-0 mt-0.5`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium space-grotesk mb-0.5 line-clamp-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {activity.title}
                  </p>
                  <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                  </p>
                </div>
                <ChevronRight size={14} className={`${theme === 'light' ? 'text-gray-500 group-hover:text-gray-700' : 'text-gray-600 group-hover:text-gray-400'} transition-colors flex-shrink-0`} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

