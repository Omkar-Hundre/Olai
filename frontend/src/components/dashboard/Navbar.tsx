import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Bell, Settings, HelpCircle, User, LogOut, Command, X, Moon, Sun, Workflow, Database, Download, Loader2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { getSearchActions, searchActions, groupActionsByCategory, getCategoryById, type SearchAction } from '@/config/searchConfig';
import { AuthService } from '@/services/auth.service';
import { useActivityStore } from '@/store/activityStore';

interface NavbarProps {
  user: any;
}

const searchPlaceholders = [
  'Search Hugging Face models...',
  'Test models in Playground...',
  'Add API keys...',
  'View system metrics...',
  'Run inference...',
  'Manage integrations...',
  'Check download progress...',
  'Configure settings...',
];


export const Navbar = ({ user }: NavbarProps) => {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const { theme, toggleTheme } = useThemeStore();
  const activities = useActivityStore((state) => state.activities);
  const removeActivity = useActivityStore((state) => state.removeActivity);
  const clearActivities = useActivityStore((state) => state.clearActivities);
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [showActivityFeed, setShowActivityFeed] = useState(false);
  const [currentPlaceholder, setCurrentPlaceholder] = useState(0);
  const [showNotification, setShowNotification] = useState(false);
  const [dismissedNotifications, setDismissedNotifications] = useState<Set<string>>(new Set());
  const dismissedNotificationsRef = useRef<Set<string>>(new Set());

  // Keep ref in sync with state
  useEffect(() => {
    dismissedNotificationsRef.current = dismissedNotifications;
  }, [dismissedNotifications]);
  const [selectedActionIndex, setSelectedActionIndex] = useState(0);
  const searchResultsRef = useRef<HTMLDivElement>(null);

  // Define handleLogout before using it in useMemo
  const handleLogout = async () => {
    try {
      await AuthService.logout();
      logout();
      navigate('/signin');
    } catch (error) {
      console.error('Logout failed:', error);
      logout();
      navigate('/signin');
    }
  };

  // Get all available search actions
  const allActions = useMemo(() => getSearchActions({
    toggleTheme,
    logout: handleLogout,
    navigate,
    showActivityFeed: () => setShowActivityFeed(true),
  }), [theme, navigate, handleLogout]);

  // Filter actions based on search query
  const filteredActions = useMemo(() => {
    return searchActions(searchQuery, allActions);
  }, [searchQuery, allActions]);

  // Group filtered actions by category
  const groupedActions = useMemo(() => {
    return groupActionsByCategory(filteredActions);
  }, [filteredActions]);

  // Get all actions in a flat array for keyboard navigation
  const allActionsFlat = useMemo(() => {
    return Object.values(groupedActions).flat();
  }, [groupedActions]);

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedActionIndex(0);
  }, [searchQuery]);

  // Auto-scroll to selected item
  useEffect(() => {
    if (searchResultsRef.current && allActionsFlat.length > 0) {
      const selectedElement = searchResultsRef.current.querySelector(`[data-action-index="${selectedActionIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });
      }
    }
  }, [selectedActionIndex, allActionsFlat.length]);

  // Apply theme to body element (for global styles)
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
  }, [theme]);

  // Animated placeholder rotation
  useEffect(() => {
    if (!searchQuery) {
      const interval = setInterval(() => {
        setCurrentPlaceholder((prev) => (prev + 1) % searchPlaceholders.length);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [searchQuery]);

  // Global search keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowGlobalSearch(true);
        setSelectedActionIndex(0);
      }
      if (e.key === 'Escape') {
        setShowGlobalSearch(false);
        setSelectedActionIndex(0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Keyboard navigation for global search
  useEffect(() => {
    if (!showGlobalSearch) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedActionIndex(prev =>
          prev < allActionsFlat.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedActionIndex(prev =>
          prev > 0 ? prev - 1 : allActionsFlat.length - 1
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (allActionsFlat[selectedActionIndex]) {
          allActionsFlat[selectedActionIndex].action();
          setShowGlobalSearch(false);
          setSearchQuery('');
          setSelectedActionIndex(0);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showGlobalSearch, allActionsFlat, selectedActionIndex]);

  // Close profile menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showProfileMenu && !target.closest('.profile-menu-container')) {
        setShowProfileMenu(false);
      }
    };

    if (showProfileMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileMenu]);

  // Close activity feed on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showActivityFeed && !target.closest('.activity-feed-container')) {
        setShowActivityFeed(false);
      }
    };

    if (showActivityFeed) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showActivityFeed]);

  // Show notification when new activity arrives
  useEffect(() => {
    // If no activities, hide notification and clear dismissed set (only if it has items)
    if (activities.length === 0) {
      setShowNotification(false);
      // Only clear dismissed notifications if the set is not empty to avoid infinite loops
      if (dismissedNotificationsRef.current.size > 0) {
        setDismissedNotifications(new Set());
      }
      return;
    }

    const latestActivity = activities[0];
    const activityId = latestActivity.id;

    // Use ref to check dismissed status without causing re-renders
    const isDismissed = dismissedNotificationsRef.current.has(activityId);

    // Only show notification if it hasn't been dismissed
    if (!isDismissed) {
      setShowNotification(true);

      // Auto-hide after 5 seconds
      const timer = setTimeout(() => {
        setShowNotification(false);
        // Mark as dismissed after auto-hide
        setDismissedNotifications(prev => {
          const newSet = new Set(prev);
          newSet.add(activityId);
          return newSet;
        });
      }, 5000);

      return () => clearTimeout(timer);
    } else {
      // Activity was already dismissed, make sure notification is hidden
      setShowNotification(false);
    }
  }, [activities]); // Only depend on activities to avoid infinite loop

  return (
    <>
      {/* iPhone-style Notification */}
      <AnimatePresence>
        {showNotification && activities.length > 0 && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            transition={{
              type: "spring",
              damping: 15,
              stiffness: 300,
              mass: 0.8
            }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[99999] w-[320px]"
          >
            <div className={`rounded-xl shadow-2xl overflow-hidden ${theme === 'light'
                ? 'bg-white border border-gray-200'
                : 'bg-white/95 border border-white/20'
              }`}>
              <div className="flex items-start gap-2.5 p-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${activities[0].type === 'workflow'
                    ? 'bg-blue-500'
                    : activities[0].type === 'model'
                      ? 'bg-purple-500'
                      : activities[0].type === 'download'
                        ? 'bg-green-500'
                        : 'bg-gray-500'
                  }`}>
                  {activities[0].type === 'workflow' && (
                    <Workflow size={14} className="text-white" />
                  )}
                  {activities[0].type === 'model' && (
                    <Database size={14} className="text-white" />
                  )}
                  {activities[0].type === 'download' && (
                    <Download size={14} className="text-white" />
                  )}
                  {activities[0].type === 'system' && (
                    <Settings size={14} className="text-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className={`text-xs font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-gray-900'
                      }`}>
                      OLAI
                    </p>
                    <button
                      onClick={() => {
                        setShowNotification(false);
                        // Mark this notification as dismissed
                        if (activities.length > 0) {
                          const activityId = activities[0].id;
                          setDismissedNotifications(prev => new Set(prev).add(activityId));
                        }
                      }}
                      className={`p-0.5 rounded transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-gray-100'
                        }`}
                    >
                      <X size={12} className={theme === 'light' ? 'text-gray-500' : 'text-gray-500'} />
                    </button>
                  </div>
                  <p className={`text-xs space-grotesk line-clamp-2 ${theme === 'light' ? 'text-gray-700' : 'text-gray-700'
                    }`}>
                    {activities[0].title}
                  </p>
                  <p className={`text-[10px] space-grotesk mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                    }`}>
                    {activities[0].time}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className={`relative z-50 h-14 border-b backdrop-blur-md flex items-center px-6 transition-all duration-600 ease-in-out ${theme === 'light'
          ? 'border-gray-200 bg-white/80'
          : 'border-white/20 bg-[#0a0c10]/95'
        }`}>
        {/* Logo */}
        <div className="flex items-center gap-3 w-72">
          <div>
            <h1 className={`text-base font-bold michroma-regular tracking-wider ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>OLAI</h1>
          </div>
        </div>

        {/* Universal Search Bar */}
        <div className="flex-1 flex justify-center px-6">
          <button
            onClick={() => setShowGlobalSearch(true)}
            className="relative w-full max-w-2xl group"
          >
            {/* Search Icon */}
            <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
              <Search className="text-gray-500" size={16} />
            </div>

            {/* Animated Placeholder */}
            <div className={`w-full pl-10 pr-20 py-2.5 border rounded-lg text-left transition-all overflow-hidden ${theme === 'light'
                ? 'bg-gray-100 border-gray-200 hover:border-gray-300'
                : 'bg-white/5 border-white/10 hover:border-white/20'
              }`}>
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentPlaceholder}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -20, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`text-sm space-grotesk inline-block ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'}`}
                >
                  {searchPlaceholders[currentPlaceholder]}
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Keyboard Shortcut Badge */}
            <div className={`absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 px-2 py-1 border rounded text-[10px] space-grotesk pointer-events-none ${theme === 'light'
                ? 'bg-gray-200 border-gray-300 text-gray-600'
                : 'bg-white/5 border-white/10 text-gray-500'
              }`}>
              <Command size={10} />
              <span>K</span>
            </div>
          </button>
        </div>

        {/* Right Icons */}
        <div className="flex items-center gap-2 w-72 justify-end">
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-2 rounded-lg transition-all group ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
              }`}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun size={16} className="transition-colors text-gray-400 group-hover:text-white" />
            ) : (
              <Moon size={16} className="transition-colors text-gray-600 group-hover:text-gray-900" />
            )}
          </button>

          {/* Notifications / Activity Feed */}
          <div className="relative activity-feed-container">
            <button
              onClick={() => setShowActivityFeed(!showActivityFeed)}
              className={`relative p-2 rounded-lg transition-all group ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
            >
              <Bell size={16} className={`transition-colors ${theme === 'light' ? 'text-gray-600 group-hover:text-gray-900' : 'text-gray-400 group-hover:text-white'}`} />
              {activities.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></span>
              )}
            </button>

            {/* Activity Feed Overlay */}
            <AnimatePresence>
              {showActivityFeed && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`absolute right-0 top-full mt-2 w-96 max-h-[600px] rounded-lg border shadow-xl overflow-hidden z-[99999] ${theme === 'light'
                      ? 'bg-white border-gray-200'
                      : 'bg-black border-white/20'
                    }`}
                >
                  {/* Header */}
                  <div className={`p-3 border-b flex items-center justify-between ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}>
                    <div className="flex items-center gap-2">
                      <Bell size={14} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                      <h3 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                        Activity
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'}`}>
                        {activities.length} updates
                      </span>
                      {activities.length > 0 && (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => {
                            clearActivities();
                            // Also clear dismissed notifications and hide the notification popup
                            setDismissedNotifications(new Set());
                            setShowNotification(false);
                          }}
                          className={`px-2 py-1 text-[10px] rounded transition-colors flex items-center gap-1 ${theme === 'light'
                              ? 'text-red-600 hover:bg-red-50 hover:text-red-700'
                              : 'text-red-400 hover:bg-red-500/10 hover:text-red-300'
                            }`}
                          title="Remove All Activities"
                        >
                          <Trash2 size={10} />
                          Clear All
                        </motion.button>
                      )}
                    </div>
                  </div>

                  {/* Activity List */}
                  <div className="overflow-y-auto max-h-[520px] p-2">
                    {activities.length > 0 ? (
                      <div className="space-y-2">
                        {activities.map((activity: any, index: number) => (
                          <motion.div
                            key={activity.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className={`rounded-lg p-2.5 transition-colors cursor-pointer group ${theme === 'light' ? 'bg-gray-50 hover:bg-gray-100' : 'bg-white/5 hover:bg-white/10'
                              }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${activity.type === 'workflow'
                                  ? theme === 'light' ? 'bg-blue-100' : 'bg-blue-500/20'
                                  : activity.type === 'model'
                                    ? theme === 'light' ? 'bg-purple-100' : 'bg-purple-500/20'
                                    : activity.type === 'download'
                                      ? theme === 'light' ? 'bg-green-100' : 'bg-green-500/20'
                                      : theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                                }`}>
                                {activity.type === 'workflow' && (
                                  <Workflow size={16} className={theme === 'light' ? 'text-blue-600' : 'text-blue-400'} />
                                )}
                                {activity.type === 'model' && (
                                  <Database size={16} className={theme === 'light' ? 'text-purple-600' : 'text-purple-400'} />
                                )}
                                {activity.type === 'download' && (
                                  activity.status === 'downloading' ? (
                                    <Loader2 size={16} className={`${theme === 'light' ? 'text-green-600' : 'text-green-400'} animate-spin`} />
                                  ) : (
                                    <Download size={16} className={theme === 'light' ? 'text-green-600' : 'text-green-400'} />
                                  )
                                )}
                                {activity.type === 'system' && (
                                  <Settings size={16} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm font-medium space-grotesk line-clamp-2 mb-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                                  }`}>
                                  {activity.title}
                                </p>
                                <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                                  }`}>
                                  {activity.time}
                                </p>
                                {activity.description && (
                                  <p className={`text-xs space-grotesk mt-1 line-clamp-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                                    }`}>
                                    {activity.description}
                                  </p>
                                )}
                                {/* Progress bar for downloads */}
                                {activity.type === 'download' && activity.progress !== undefined && activity.status !== 'completed' && activity.status !== 'error' && (
                                  <div className="mt-2">
                                    <div className={`h-1.5 rounded-full overflow-hidden ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                                      }`}>
                                      <div
                                        className="h-full bg-green-500 transition-all duration-300"
                                        style={{ width: `${activity.progress}%` }}
                                      />
                                    </div>
                                    <p className={`text-[10px] space-grotesk mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                                      }`}>
                                      {activity.progress}%
                                    </p>
                                  </div>
                                )}
                              </div>
                              {/* Dismiss Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeActivity(activity.id);
                                }}
                                className={`opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-500/10 ${theme === 'light' ? 'text-gray-400 hover:text-red-600' : 'text-gray-500 hover:text-red-400'
                                  }`}
                                title="Dismiss"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <Bell size={32} className={`mx-auto mb-2 ${theme === 'light' ? 'text-gray-300' : 'text-gray-700'}`} />
                        <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                          No activities yet
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Settings */}
          <button
            onClick={() => navigate('/settings')}
            className={`p-2 rounded-lg transition-all group ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}
          >
            <Settings size={16} className={`transition-colors ${theme === 'light' ? 'text-gray-600 group-hover:text-gray-900' : 'text-gray-400 group-hover:text-white'}`} />
          </button>

          {/* Help & Feedback */}
          <button className={`p-2 rounded-lg transition-all group ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'}`}>
            <HelpCircle size={16} className={`transition-colors ${theme === 'light' ? 'text-gray-600 group-hover:text-gray-900' : 'text-gray-400 group-hover:text-white'}`} />
          </button>

          {/* Divider */}
          <div className={`w-px h-6 ${theme === 'light' ? 'bg-gray-200' : 'bg-white/20'}`}></div>

          {/* Profile */}
          <div className="relative profile-menu-container">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all group ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                }`}
            >
              <div className={`w-7 h-7 bg-gradient-to-br rounded-full flex items-center justify-center border ${theme === 'light'
                  ? 'from-gray-300 to-gray-200 border-gray-300'
                  : 'from-white/20 to-white/5 border-white/20'
                }`}>
                <User size={14} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
              </div>
              <div className="text-left">
                <p className={`text-xs font-medium space-grotesk leading-none ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {user?.firstName || 'User'}
                </p>
                <p className={`text-[9px] space-grotesk leading-none mt-0.5 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                  {user?.email?.split('@')[0]}
                </p>
              </div>
            </button>

            {/* Profile Dropdown */}
            <AnimatePresence>
              {showProfileMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`absolute right-0 top-full mt-2 w-56 rounded-lg border shadow-xl overflow-hidden z-[99999] ${theme === 'light'
                      ? 'bg-white border-gray-200'
                      : 'bg-black border-white/20'
                    }`}
                >
                  <div className={`p-3 border-b ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}>
                    <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                      {user?.firstName || 'User'}
                    </p>
                    <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>{user?.email}</p>
                  </div>
                  <div className="p-2">
                    <button className={`w-full px-3 py-2 text-left text-sm rounded space-grotesk transition-colors ${theme === 'light'
                        ? 'text-gray-700 hover:bg-gray-100'
                        : 'text-gray-300 hover:bg-white/10'
                      }`}>
                      Profile Settings
                    </button>
                    <button
                      onClick={() => {
                        navigate('/settings');
                        setShowProfileMenu(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-sm rounded space-grotesk transition-colors flex items-center gap-2 ${theme === 'light'
                          ? 'text-gray-700 hover:bg-gray-100'
                          : 'text-gray-300 hover:bg-white/10'
                        }`}
                    >
                      <Settings size={14} />
                      Settings
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-red-500/10 rounded space-grotesk transition-colors flex items-center gap-2"
                    >
                      <LogOut size={14} />
                      Logout
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>

      {/* Global Search Modal */}
      <AnimatePresence>
        {showGlobalSearch && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGlobalSearch(false)}
              className={`fixed inset-0 backdrop-blur-md z-[99998] ${theme === 'light' ? 'bg-gray-900/80' : 'bg-black/80'}`}
            />

            {/* Search Modal */}
            <div className="fixed top-20 left-0 right-0 flex justify-center px-4 z-[99999]">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -20 }}
                transition={{ duration: 0.2 }}
                className="w-full max-w-3xl"
              >
                <div className={`rounded-xl border shadow-2xl overflow-hidden ${theme === 'light'
                    ? 'bg-white border-gray-200'
                    : 'bg-black border-white/20'
                  }`}>
                  {/* Search Input */}
                  <div className={`relative border-b ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}>
                    <Search className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`} size={20} />
                    <input
                      type="text"
                      placeholder="Search anything..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      autoFocus
                      className={`w-full pl-12 pr-12 py-4 bg-transparent text-lg focus:outline-none space-grotesk ${theme === 'light'
                          ? 'text-gray-900 placeholder-gray-500'
                          : 'text-white placeholder-gray-500'
                        }`}
                    />
                    <button
                      onClick={() => setShowGlobalSearch(false)}
                      className={`absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                        }`}
                    >
                      <X size={18} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
                    </button>
                  </div>

                  {/* Search Results */}
                  <div ref={searchResultsRef} className="max-h-96 overflow-y-auto p-3">
                    {filteredActions.length > 0 ? (
                      <div className="space-y-4">
                        {Object.entries(groupedActions).map(([categoryId, actions]) => {
                          const category = getCategoryById(categoryId);
                          if (!category || actions.length === 0) return null;

                          return (
                            <div key={categoryId} className="space-y-2">
                              <p className={`text-[10px] uppercase tracking-wider space-grotesk px-2 py-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'}`}>
                                {category.title}
                              </p>
                              {actions.map((action: SearchAction) => {
                                const Icon = action.icon;
                                // Find the global index of this action
                                const globalIndex = allActionsFlat.findIndex(a => a.id === action.id);
                                const isSelected = globalIndex === selectedActionIndex;

                                return (
                                  <button
                                    key={action.id}
                                    data-action-index={globalIndex}
                                    onClick={() => {
                                      action.action();
                                      setShowGlobalSearch(false);
                                      setSearchQuery('');
                                      setSelectedActionIndex(0);
                                    }}
                                    className={`w-full px-3 py-3 text-left rounded-lg space-grotesk transition-colors group ${isSelected
                                        ? theme === 'light'
                                          ? 'bg-blue-100 border border-blue-300'
                                          : 'bg-blue-500/20 border border-blue-500/30'
                                        : theme === 'light'
                                          ? 'hover:bg-gray-100'
                                          : 'hover:bg-white/10'
                                      }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                                        }`}>
                                        <Icon size={16} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className={`text-sm font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                                          {action.title}
                                        </p>
                                        <p className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                                          {action.description}
                                        </p>
                                      </div>
                                      {action.shortcut && (
                                        <kbd className={`px-2 py-1 border rounded text-[10px] flex-shrink-0 ${theme === 'light'
                                            ? 'bg-gray-100 border-gray-300 text-gray-600'
                                            : 'bg-white/5 border-white/10 text-gray-500'
                                          }`}>
                                          {action.shortcut}
                                        </kbd>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 text-center">
                        <Search size={32} className={`mx-auto mb-2 ${theme === 'light' ? 'text-gray-300' : 'text-gray-700'}`} />
                        <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                          {searchQuery ? `No results found for "${searchQuery}"` : 'Start typing to search...'}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className={`border-t px-4 py-2 flex items-center justify-between ${theme === 'light'
                      ? 'border-gray-200 bg-gray-50'
                      : 'border-white/10 bg-white/5'
                    }`}>
                    <div className={`flex items-center gap-3 text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-500' : 'text-gray-600'}`}>
                      <span className="flex items-center gap-1">
                        <kbd className={`px-1.5 py-0.5 rounded ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                          }`}>↑</kbd>
                        <kbd className={`px-1.5 py-0.5 rounded ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                          }`}>↓</kbd>
                        Navigate
                      </span>
                      <span className="flex items-center gap-1">
                        <kbd className={`px-1.5 py-0.5 rounded ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                          }`}>↵</kbd>
                        Select
                      </span>
                      <span className="flex items-center gap-1">
                        <kbd className={`px-1.5 py-0.5 rounded ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'
                          }`}>ESC</kbd>
                        Close
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

