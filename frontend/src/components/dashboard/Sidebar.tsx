import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  Settings,
  Database,
  Layers,
  Box,
  Sparkles
} from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';

interface SidebarProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

const sidebarTabs = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'models', label: 'Models', icon: Database },
  { id: 'playground', label: 'Playground', icon: Sparkles },
  { id: 'integrations', label: 'Integrations', icon: Layers },
  { id: 'plugins', label: 'Plugins', icon: Box },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar = ({ activeTab = 'home', onTabChange }: SidebarProps) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isManuallyCollapsed, setIsManuallyCollapsed] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { theme } = useThemeStore();
  const navigate = useNavigate();

  const handleTabClick = (tabId: string) => {
    // Navigate to different pages based on tab
    switch (tabId) {
      case 'home':
        navigate('/dashboard');
        break;
      case 'models':
        navigate('/dashboard?tab=models');
        break;
      case 'playground':
        navigate('/playground');
        break;
      case 'integrations':
        navigate('/dashboard?tab=integrations');
        break;
      case 'plugins':
        navigate('/dashboard?tab=plugins');
        break;
      case 'settings':
        navigate('/settings');
        break;
      default:
        if (onTabChange) {
          onTabChange(tabId);
        }
        break;
    }
  };

  const handleToggle = () => {
    const newState = !isCollapsed;
    setIsCollapsed(newState);
    setIsManuallyCollapsed(newState);
  };

  const handleMouseEnter = (e: React.MouseEvent) => {
    // Don't expand if hovering over the button
    if (buttonRef.current && buttonRef.current.contains(e.target as Node)) {
      return;
    }
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  // Determine if sidebar should be expanded
  const isExpanded = isHovered || !isManuallyCollapsed;

  return (
    <motion.div
      initial={false}
      animate={{ width: isExpanded ? 240 : 64 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative border-r flex flex-col transition-colors duration-600 ease-in-out ${theme === 'light' ? 'border-gray-200 bg-white' : 'border-white/10 bg-black/40'
        }`}
    >
      {/* Collapse/Expand Button */}
      <button
        ref={buttonRef}
        onClick={handleToggle}
        onMouseEnter={(e) => e.stopPropagation()}
        className={`absolute -right-4 bottom-20 z-10 w-8 h-8 rounded-lg shadow-lg flex items-center justify-center transition-all ${theme === 'light'
          ? 'bg-white border-2 border-gray-200 hover:bg-gray-50 hover:border-gray-300 text-gray-700'
          : 'bg-black border-2 border-white/20 hover:bg-white/10 hover:border-white/30 text-white'
          }`}
      >
        {isManuallyCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>

      {/* Navigation Tabs */}
      <div className="flex-1 overflow-y-auto py-4 pt-6">
        <div className="space-y-1 px-2">
          {sidebarTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${isActive
                  ? theme === 'light'
                    ? 'bg-gray-900 text-white'
                    : 'bg-white/10 text-white'
                  : theme === 'light'
                    ? 'text-gray-600 hover:bg-gray-100'
                    : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
              >
                <Icon size={18} className="flex-shrink-0" />
                <AnimatePresence mode="wait">
                  {isExpanded && (
                    <motion.span
                      key="label"
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.2 }}
                      className="text-sm font-medium space-grotesk whitespace-nowrap overflow-hidden"
                    >
                      {tab.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar Footer */}
      <div className={`flex-shrink-0 p-4 border-t transition-colors duration-600 ease-in-out ${theme === 'light' ? 'border-gray-200' : 'border-white/10'
        }`}>
        <AnimatePresence mode="wait">
          {isExpanded ? (
            <motion.div
              key="expanded-footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'
                }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span>Version</span>
                <span className={theme === 'light' ? 'text-gray-700' : 'text-gray-400'}>0.1.0</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Status</span>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                  <span className="text-green-500">Active</span>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="collapsed-footer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex justify-center"
            >
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

