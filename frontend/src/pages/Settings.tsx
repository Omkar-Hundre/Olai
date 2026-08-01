import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  Palette,
  Key,
  Database,
  Bell,
  Shield,
  Monitor,
  Settings as SettingsIcon,
  ChevronLeft,
  Save,
  X,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Check,
  FolderOpen,
  BarChart3,
  Search,
  Loader2,
  Edit,
} from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { useAuthStore } from '@/store/authStore';
import { Navbar } from '@/components/dashboard/Navbar';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { StatusBar } from '@/components/dashboard/StatusBar';
import { HealthMetrics } from '@/components/dashboard/HealthMetrics';
import { APIKeyService, APIKey } from '@/services/apikey.service';
import { API_PROVIDERS, getProviderById, getCategories, searchProviders } from '@/config/apiProviders';
import { AddAPIKeyModal } from '@/components/settings/AddAPIKeyModal';
import { systemService, SystemInfo } from '@/services/system.service';
import { UserSettingsService } from '@/services/user-settings.service';
import { useActivityStore } from '@/store/activityStore';

type SettingsTab = 'profile' | 'appearance' | 'api-keys' | 'notifications' | 'security' | 'system' | 'projects';

export const Settings = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { theme } = useThemeStore();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [isSidebarCollapsed] = useState(true);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [showSaveNotification, setShowSaveNotification] = useState(false);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isLoadingSystemInfo, setIsLoadingSystemInfo] = useState(false);

  // Handle URL parameters for tab navigation
  useEffect(() => {
    const tab = searchParams.get('tab') as SettingsTab;
    if (tab && ['profile', 'appearance', 'api-keys', 'notifications', 'security', 'system', 'projects'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  // Mock system metrics for HealthMetrics component
  const mockMetrics = {
    system: {
      cpu: 45,
      memory: 62,
      disk: 38,
      gpu: 28,
    }
  };



  const tabs = [
    { id: 'profile' as SettingsTab, label: 'Profile', icon: User, description: 'Manage your account information' },
    { id: 'appearance' as SettingsTab, label: 'Appearance', icon: Palette, description: 'Customize the look and feel' },
    { id: 'api-keys' as SettingsTab, label: 'API Keys', icon: Key, description: 'Manage your API keys' },
    { id: 'projects' as SettingsTab, label: 'Projects', icon: FolderOpen, description: 'Project overview and management' },
    { id: 'notifications' as SettingsTab, label: 'Notifications', icon: Bell, description: 'Notification preferences' },
    { id: 'security' as SettingsTab, label: 'Security', icon: Shield, description: 'Security and privacy settings' },
    { id: 'system' as SettingsTab, label: 'System', icon: Monitor, description: 'System resources and performance' },
  ];

  const handleSave = () => {
    setShowSaveNotification(true);
    setTimeout(() => setShowSaveNotification(false), 3000);
  };

  // System info functions
  const fetchSystemInfo = async () => {
    setIsLoadingSystemInfo(true);
    try {
      // Try to get from database first
      const info = await systemService.getSystemInfo();
      setSystemInfo(info);
      console.log('✅ System info loaded from database');
    } catch (error) {
      console.error('⚠️ Failed to fetch system info from database, collecting fresh data...', error);
      // If not in database, collect fresh data
      try {
        const freshInfo = await systemService.collectSystemInfo();
        setSystemInfo(freshInfo);
        console.log('✅ Fresh system info collected and saved');
      } catch (collectError) {
        console.error('❌ Failed to collect system info:', collectError);
      }
    } finally {
      setIsLoadingSystemInfo(false);
    }
  };

  const refreshSystemInfo = async () => {
    setIsLoadingSystemInfo(true);
    try {
      // Call backend to collect and save fresh system info
      const info = await systemService.collectSystemInfo();
      setSystemInfo(info);
      console.log('✅ System info refreshed successfully');
    } catch (error) {
      console.error('❌ Failed to refresh system info:', error);
      // Show error notification
      alert('Failed to refresh system information. Please try again.');
    } finally {
      setIsLoadingSystemInfo(false);
    }
  };

  // Auto-fetch system info on component mount
  useEffect(() => {
    fetchSystemInfo();
  }, []);

  return (
    <>
      <div className={`h-screen flex flex-col ${theme === 'light' ? 'bg-gray-50 text-gray-900' : 'bg-black text-white'}`}>
        {/* Navbar with maximum z-index to ensure it's always on top */}
        <div className="relative z-[100000]">
          <Navbar user={user} />
        </div>

        <div className="flex flex-1 overflow-hidden">
          <Sidebar
            activeTab="settings"
          />

          <main className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-8 py-8">
              {/* Header */}
              <div className="mb-8">
                <button
                  onClick={() => navigate('/dashboard')}
                  className={`flex items-center gap-2 mb-4 text-sm space-grotesk transition-colors ${theme === 'light' ? 'text-gray-600 hover:text-gray-900' : 'text-gray-500 hover:text-white'
                    }`}
                >
                  <ChevronLeft size={16} />
                  Back to Dashboard
                </button>

                <div className="flex items-center justify-between">
                  <div>
                    <h1 className={`text-2xl font-bold michroma mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                      Settings
                    </h1>
                    <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                      Manage your account settings and preferences
                    </p>
                  </div>

                  <button
                    onClick={handleSave}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
                      ? 'bg-gray-900 text-white hover:bg-gray-800'
                      : 'bg-white text-black hover:bg-gray-200'
                      }`}
                  >
                    <Save size={16} />
                    Save Changes
                  </button>
                </div>
              </div>

              {/* Save Notification */}
              <AnimatePresence>
                {showSaveNotification && (
                  <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className={`fixed top-20 right-8 z-[9998] px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 ${theme === 'light' ? 'bg-white border border-gray-200' : 'bg-gray-900 border border-white/10'
                      }`}
                  >
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                      Settings saved successfully
                    </p>
                    <button
                      onClick={() => setShowSaveNotification(false)}
                      className={theme === 'light' ? 'text-gray-500 hover:text-gray-900' : 'text-gray-500 hover:text-white'}
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Settings Content */}
              <div className="flex gap-6">
                {/* Sidebar Tabs */}
                <motion.div
                  className="flex-shrink-0"
                  initial={false}
                  animate={{ width: isSidebarCollapsed && !isSidebarHovered ? 64 : 240 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  onMouseEnter={() => setIsSidebarHovered(true)}
                  onMouseLeave={() => setIsSidebarHovered(false)}
                >
                  <div className={`glass-effect rounded-lg sticky top-8 p-4 ${theme === 'light' ? 'bg-white' : ''
                    }`}>
                    <div className="space-y-1">
                      {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        const isExpanded = !isSidebarCollapsed || isSidebarHovered;

                        return (
                          <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`w-full flex items-center px-3 py-2.5 rounded-lg transition-all space-grotesk text-sm ${isActive
                              ? theme === 'light'
                                ? 'bg-gray-900 text-white'
                                : 'bg-white text-black'
                              : theme === 'light'
                                ? 'text-gray-700 hover:bg-gray-100'
                                : 'text-gray-400 hover:bg-white/5'
                              }`}
                            title={!isExpanded ? tab.label : undefined}
                          >
                            <div className={`flex items-center w-full ${!isExpanded ? 'justify-center' : 'gap-3'}`}>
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
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>

                {/* Content Area */}
                <div className="flex-1 min-w-0">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-6"
                    >
                      {/* Tab Header */}
                      <div className={`glass-effect rounded-lg p-6 ${theme === 'light' ? 'bg-white' : ''}`}>
                        <div className="flex items-start gap-4">
                          {(() => {
                            const currentTab = tabs.find(t => t.id === activeTab);
                            const Icon = currentTab?.icon || SettingsIcon;
                            return (
                              <>
                                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${theme === 'light' ? 'bg-gray-100' : 'bg-white/10'
                                  }`}>
                                  <Icon size={24} className={theme === 'light' ? 'text-gray-900' : 'text-white'} />
                                </div>
                                <div>
                                  <h2 className={`text-xl font-bold michroma mb-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                                    }`}>
                                    {currentTab?.label}
                                  </h2>
                                  <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'
                                    }`}>
                                    {currentTab?.description}
                                  </p>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Tab Content */}
                      {activeTab === 'profile' && <ProfileSettings />}
                      {activeTab === 'appearance' && <AppearanceSettings />}
                      {activeTab === 'api-keys' && <APIKeysSettings />}
                      {activeTab === 'projects' && <ProjectsSettings />}
                      {activeTab === 'notifications' && <NotificationsSettings />}
                      {activeTab === 'security' && <SecuritySettings />}
                      {activeTab === 'system' && (
                        <SystemSettings
                          metrics={mockMetrics}
                          systemInfo={systemInfo}
                          isLoading={isLoadingSystemInfo}
                          onRefresh={refreshSystemInfo}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      <StatusBar status="active" />
    </>
  );
};

// Profile Settings Component
const ProfileSettings = () => {
  const { theme } = useThemeStore();
  const { user, setUser } = useAuthStore();
  const [formData, setFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    username: user?.username || '',
    phone: user?.phone || '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);

    try {
      const response = await UserSettingsService.updateProfile(formData);

      // Update user in auth store
      setUser(response.data.user);

      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Failed to update profile' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`glass-effect rounded-lg p-6 space-y-6 ${theme === 'light' ? 'bg-white' : ''}`}>
      {message && (
        <div className={`p-3 rounded-lg ${message.type === 'success'
          ? theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'
          : theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'
          }`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        <div>
          <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            First Name
          </label>
          <input
            type="text"
            value={formData.firstName}
            onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
            className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
              ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
              : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
              } focus:outline-none`}
          />
        </div>

        <div>
          <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            Last Name
          </label>
          <input
            type="text"
            value={formData.lastName}
            onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
            className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
              ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
              : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
              } focus:outline-none`}
          />
        </div>
      </div>

      <div>
        <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Email
        </label>
        <input
          type="email"
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
            ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
            : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
            } focus:outline-none`}
        />
      </div>

      <div>
        <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Username
        </label>
        <input
          type="text"
          value={formData.username}
          onChange={(e) => setFormData({ ...formData, username: e.target.value })}
          className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
            ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
            : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
            } focus:outline-none`}
        />
      </div>

      <div>
        <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Phone
        </label>
        <input
          type="tel"
          value={formData.phone}
          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
            ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
            : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
            } focus:outline-none`}
        />
      </div>

      <button
        type="submit"
        disabled={isSaving}
        className={`px-6 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
          ? 'bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400'
          : 'bg-white text-black hover:bg-gray-200 disabled:bg-gray-600'
          } disabled:cursor-not-allowed`}
      >
        {isSaving ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  );
};

// Appearance Settings Component
const AppearanceSettings = () => {
  const { theme, toggleTheme } = useThemeStore();

  return (
    <div className={`glass-effect rounded-lg p-6 space-y-6 ${theme === 'light' ? 'bg-white' : ''}`}>
      <div>
        <label className={`block text-sm font-medium space-grotesk mb-3 ${theme === 'light' ? 'text-gray-900' : 'text-white'
          }`}>
          Theme
        </label>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => theme === 'light' ? null : toggleTheme()}
            className={`p-4 rounded-lg border-2 transition-all ${theme === 'light'
              ? 'border-gray-900 bg-gray-50'
              : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-white border border-gray-200 flex items-center justify-center">
                <div className="w-6 h-6 rounded bg-gray-900" />
              </div>
              <div className="text-left">
                <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Light
                </p>
                <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                  Bright and clean
                </p>
              </div>
            </div>
          </button>

          <button
            onClick={() => theme === 'dark' ? null : toggleTheme()}
            className={`p-4 rounded-lg border-2 transition-all ${theme === 'dark'
              ? 'border-white bg-white/5'
              : 'border-gray-200 bg-white hover:bg-gray-50'
              }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-900 border border-white/10 flex items-center justify-center">
                <div className="w-6 h-6 rounded bg-white" />
              </div>
              <div className="text-left">
                <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Dark
                </p>
                <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                  Easy on the eyes
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

// API Keys Settings Component
const APIKeysSettings = () => {
  const { theme } = useThemeStore();
  const [apiKeys, setApiKeys] = useState<APIKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showKeys, setShowKeys] = useState<{ [key: string]: boolean }>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'browse' | 'saved'>('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<any>(null);
  const [decryptedKeys, setDecryptedKeys] = useState<{ [key: string]: string }>({});
  const [loadingDecrypted, setLoadingDecrypted] = useState<{ [key: string]: boolean }>({});
  const [editingKey, setEditingKey] = useState<APIKey | null>(null);

  const categories = getCategories();

  // Load API keys
  useEffect(() => {
    loadAPIKeys();
  }, []);

  const loadAPIKeys = async () => {
    try {
      setIsLoading(true);
      const keys = await APIKeyService.getAPIKeys();
      setApiKeys(keys);
    } catch (error) {
      console.error('Failed to load API keys:', error);
      // Set empty array to prevent UI errors
      setApiKeys([]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleShowKey = async (id: string) => {
    const isShowing = showKeys[id];

    if (!isShowing && !decryptedKeys[id]) {
      // Need to fetch decrypted key
      try {
        setLoadingDecrypted(prev => ({ ...prev, [id]: true }));
        const decrypted = await APIKeyService.getDecryptedKey(id);
        setDecryptedKeys(prev => ({ ...prev, [id]: decrypted.keyValue }));
      } catch (error) {
        console.error('Failed to decrypt key:', error);
        alert('Failed to load API key. Please try again.');
        return;
      } finally {
        setLoadingDecrypted(prev => ({ ...prev, [id]: false }));
      }
    }

    setShowKeys(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyKey = async (id: string) => {
    try {
      let valueToCopy = decryptedKeys[id];

      if (!valueToCopy) {
        // Fetch decrypted key if not already loaded
        setLoadingDecrypted(prev => ({ ...prev, [id]: true }));
        const decrypted = await APIKeyService.getDecryptedKey(id);
        valueToCopy = decrypted.keyValue;
        setDecryptedKeys(prev => ({ ...prev, [id]: valueToCopy }));
        setLoadingDecrypted(prev => ({ ...prev, [id]: false }));
      }

      navigator.clipboard.writeText(valueToCopy);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (error) {
      console.error('Failed to copy key:', error);
      alert('Failed to copy API key. Please try again.');
    }
  };

  const handleEdit = (key: APIKey) => {
    setEditingKey(key);
    setShowAddModal(true);
  };

  const handleEditSuccess = () => {
    loadAPIKeys();
    setEditingKey(null);
    // Clear decrypted keys cache for the edited key
    if (editingKey) {
      setDecryptedKeys(prev => {
        const updated = { ...prev };
        delete updated[editingKey.id];
        return updated;
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this API key?')) return;

    try {
      setDeletingId(id);
      await APIKeyService.deleteAPIKey(id);
      await loadAPIKeys();
    } catch (error) {
      console.error('Failed to delete API key:', error);
      alert('Failed to delete API key');
    } finally {
      setDeletingId(null);
    }
  };

  const handleProviderSelect = (provider: any) => {
    setSelectedProvider(provider);
    setShowAddModal(true);
  };


  const handleAddSuccess = () => {
    loadAPIKeys();
    setViewMode('saved');
  };

  // Filter providers
  const filteredProviders = searchQuery
    ? searchProviders(searchQuery)
    : selectedCategory === 'all'
      ? API_PROVIDERS
      : API_PROVIDERS.filter(p => p.category === selectedCategory);

  // Filter saved keys by search
  const filteredKeys = apiKeys.filter(key =>
    key.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    key.provider.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header with Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h3 className={`text-lg font-semibold michroma ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
            API Keys Management
          </h3>
          <div className={`px-3 py-1 rounded-full text-xs font-medium space-grotesk ${theme === 'light' ? 'bg-gray-100 text-gray-700' : 'bg-white/10 text-gray-300'
            }`}>
            {apiKeys.length} configured
          </div>
        </div>

        <div className={`inline-flex items-center gap-1 p-1 rounded-xl ${theme === 'light' ? 'bg-gray-100' : 'bg-white/5'
          }`}>
          <button
            onClick={() => setViewMode('browse')}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium space-grotesk transition-all flex items-center gap-2 ${viewMode === 'browse'
              ? theme === 'light'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'bg-white/10 text-white'
              : theme === 'light'
                ? 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
          >
            <Search size={16} />
            Browse Services
          </button>
          <button
            onClick={() => setViewMode('saved')}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium space-grotesk transition-all flex items-center gap-2 ${viewMode === 'saved'
              ? theme === 'light'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'bg-white/10 text-white'
              : theme === 'light'
                ? 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
          >
            <Key size={16} />
            My Keys
          </button>
        </div>
      </div>

      {/* Browse Services View */}
      {viewMode === 'browse' && (
        <div className="space-y-6">
          {/* Search and Categories */}
          <div className="space-y-4">
            <div className="relative">
              <Search
                size={18}
                className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'
                  }`}
              />
              <input
                type="text"
                placeholder="Search for AI providers, social platforms, cloud services..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-12 pr-4 py-3 rounded-xl space-grotesk text-sm transition-colors ${theme === 'light'
                  ? 'bg-gray-50 border border-gray-200 text-gray-900 focus:border-gray-400 focus:bg-white'
                  : 'bg-white/5 border border-white/10 text-white focus:border-white/20 focus:bg-white/10'
                  } focus:outline-none`}
              />
            </div>

            {/* Categories */}
            {!searchQuery && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedCategory('all')}
                  className={`px-4 py-2.5 rounded-lg text-sm font-medium space-grotesk transition-all flex items-center gap-2 ${selectedCategory === 'all'
                    ? theme === 'light'
                      ? 'bg-gray-900 text-white shadow-sm'
                      : 'bg-white text-black'
                    : theme === 'light'
                      ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      : 'bg-white/5 text-gray-400 hover:bg-white/10'
                    }`}
                >
                  <img src="https://cdn-icons-png.flaticon.com/512/2103/2103633.png" alt="All" className="w-4 h-4" />
                  All Services
                </button>
                {categories.map(category => (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={`px-4 py-2.5 rounded-lg text-sm font-medium space-grotesk transition-all flex items-center gap-2 ${selectedCategory === category.id
                      ? theme === 'light'
                        ? 'bg-gray-900 text-white shadow-sm'
                        : 'bg-white text-black'
                      : theme === 'light'
                        ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        : 'bg-white/5 text-gray-400 hover:bg-white/10'
                      }`}
                  >
                    <img src={category.icon} alt={category.label} className="w-4 h-4" />
                    {category.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Providers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProviders.map(provider => (
              <button
                key={provider.id}
                onClick={() => handleProviderSelect(provider)}
                className={`p-6 rounded-xl border text-left transition-all hover:scale-[1.02] group ${theme === 'light'
                  ? 'bg-white border-gray-200 hover:border-gray-300 hover:shadow-lg'
                  : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10'
                  }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
                    <img
                      src={provider.icon}
                      alt={provider.name}
                      className="w-8 h-8 object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                    <div className="hidden w-8 h-8 bg-gray-200 rounded flex items-center justify-center text-gray-600 text-sm font-semibold">
                      {provider.name.charAt(0)}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                        }`}>
                        {provider.name}
                      </h3>
                      {provider.popular && (
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-blue-500/20 text-blue-400">
                          POPULAR
                        </span>
                      )}
                    </div>
                    <p className={`text-xs space-grotesk line-clamp-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                      }`}>
                      {provider.description}
                    </p>
                    {provider.models && (
                      <p className={`text-[10px] space-grotesk mt-2 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                        }`}>
                        {provider.models.length} models available
                      </p>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {filteredProviders.length === 0 && (
            <div className="text-center py-16">
              <Search size={48} className={`mx-auto mb-4 ${theme === 'light' ? 'text-gray-300' : 'text-gray-700'}`} />
              <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                No providers found matching "{searchQuery}"
              </p>
            </div>
          )}
        </div>
      )}

      {/* Saved API Keys View */}
      {viewMode === 'saved' && (
        <div className="space-y-6">
          {/* Search */}
          {apiKeys.length > 0 && (
            <div className="relative">
              <Search
                size={18}
                className={`absolute left-4 top-1/2 -translate-y-1/2 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'
                  }`}
              />
              <input
                type="text"
                placeholder="Search your API keys..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-12 pr-4 py-3 rounded-xl space-grotesk text-sm transition-colors ${theme === 'light'
                  ? 'bg-gray-50 border border-gray-200 text-gray-900 focus:border-gray-400 focus:bg-white'
                  : 'bg-white/5 border border-white/10 text-white focus:border-white/20 focus:bg-white/10'
                  } focus:outline-none`}
              />
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 size={32} className={`animate-spin ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
            </div>
          )}

          {/* Empty State */}
          {!isLoading && apiKeys.length === 0 && (
            <div className={`text-center py-16 rounded-xl border-2 border-dashed ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'
              }`}>
              <Key size={64} className={`mx-auto mb-6 ${theme === 'light' ? 'text-gray-300' : 'text-gray-700'}`} />
              <h3 className={`text-lg font-semibold space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                No API keys configured
              </h3>
              <p className={`text-sm space-grotesk mb-6 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'
                }`}>
                Connect your first service to get started with OLAI
              </p>
              <button
                onClick={() => setViewMode('browse')}
                className={`px-6 py-3 rounded-xl text-sm font-semibold space-grotesk transition-colors ${theme === 'light'
                  ? 'bg-gray-900 text-white hover:bg-gray-800'
                  : 'bg-white text-black hover:bg-gray-200'
                  }`}
              >
                Browse Services
              </button>
            </div>
          )}

          {/* API Keys Table */}
          {!isLoading && filteredKeys.length > 0 && (
            <div className={`rounded-xl border overflow-hidden ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-white/5 border-white/10'
              }`}>
              {/* Table Header */}
              <div className={`px-4 md:px-6 py-4 border-b ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-white/5 border-white/10'
                }`}>
                <div className="grid grid-cols-12 gap-2 md:gap-4 items-center">
                  <div className="col-span-4 md:col-span-3">
                    <h4 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      Name
                    </h4>
                  </div>
                  <div className="col-span-3 md:col-span-2">
                    <h4 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      Provider
                    </h4>
                  </div>
                  <div className="col-span-3 md:col-span-4">
                    <h4 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      API Key
                    </h4>
                  </div>
                  <div className="col-span-1 md:col-span-2 hidden md:block">
                    <h4 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      Last Used
                    </h4>
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <h4 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'
                      }`}>
                      Actions
                    </h4>
                  </div>
                </div>
              </div>

              {/* Table Body */}
              <div className="divide-y divide-gray-200 dark:divide-white/10">
                {filteredKeys.map((key) => {
                  const provider = getProviderById(key.provider);
                  return (
                    <div key={key.id} className="px-4 md:px-6 py-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                      <div className="grid grid-cols-12 gap-2 md:gap-4 items-center">
                        {/* Name Column */}
                        <div className="col-span-4 md:col-span-3">
                          <div className="flex items-center gap-2 md:gap-3">
                            <div className="w-6 h-6 md:w-8 md:h-8 rounded-lg overflow-hidden bg-white border border-gray-200 flex items-center justify-center flex-shrink-0">
                              {provider && (
                                <img
                                  src={provider.icon}
                                  alt={provider.name}
                                  className="w-4 h-4 md:w-5 md:h-5 object-contain"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              )}
                              <div className="hidden w-4 h-4 md:w-5 md:h-5 bg-gray-200 rounded flex items-center justify-center text-gray-600 text-xs font-semibold">
                                {key.name.charAt(0)}
                              </div>
                            </div>
                            <div className="min-w-0">
                              <h3 className={`text-xs md:text-sm font-medium space-grotesk truncate ${theme === 'light' ? 'text-gray-900' : 'text-white'
                                }`}>
                                {key.name}
                              </h3>
                            </div>
                          </div>
                        </div>

                        {/* Provider Column */}
                        <div className="col-span-3 md:col-span-2">
                          <span className={`text-xs md:text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                            }`}>
                            {provider?.name || key.provider}
                          </span>
                        </div>

                        {/* API Key Column */}
                        <div className="col-span-3 md:col-span-4">
                          <div className="flex items-center gap-1 md:gap-2">
                            <input
                              type={showKeys[key.id] ? 'text' : 'password'}
                              value={showKeys[key.id] ? (decryptedKeys[key.id] || (loadingDecrypted[key.id] ? 'Loading...' : key.maskedKey)) : key.maskedKey}
                              readOnly
                              className={`flex-1 px-2 md:px-3 py-1.5 md:py-2 rounded-md space-grotesk text-xs md:text-sm transition-colors ${theme === 'light'
                                ? 'bg-gray-50 border border-gray-200 text-gray-900'
                                : 'bg-white/5 border border-white/10 text-white'
                                } focus:outline-none`}
                            />
                            <button
                              onClick={() => toggleShowKey(key.id)}
                              disabled={loadingDecrypted[key.id]}
                              className={`p-1 md:p-1.5 rounded-md transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                              title={showKeys[key.id] ? 'Hide' : 'View'}
                            >
                              {loadingDecrypted[key.id] ? (
                                <Loader2 size={12} className={`animate-spin md:w-3.5 md:h-3.5 ${theme === 'light' ? 'text-gray-700' : 'text-white'}`} />
                              ) : showKeys[key.id] ? (
                                <EyeOff size={12} className={`md:w-3.5 md:h-3.5 ${theme === 'light' ? 'text-gray-700' : 'text-white'}`} />
                              ) : (
                                <Eye size={12} className={`md:w-3.5 md:h-3.5 ${theme === 'light' ? 'text-gray-700' : 'text-white'}`} />
                              )}
                            </button>
                            <button
                              onClick={() => copyKey(key.id)}
                              disabled={loadingDecrypted[key.id]}
                              className={`p-1 md:p-1.5 rounded-md transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                              title="Copy"
                            >
                              {copiedKey === key.id ? (
                                <Check size={12} className="text-green-500 md:w-3.5 md:h-3.5" />
                              ) : (
                                <Copy size={12} className={`md:w-3.5 md:h-3.5 ${theme === 'light' ? 'text-gray-700' : 'text-white'}`} />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Last Used Column */}
                        <div className="col-span-1 md:col-span-2 hidden md:block">
                          <span className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                            }`}>
                            {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : 'Never'}
                          </span>
                        </div>

                        {/* Actions Column */}
                        <div className="col-span-2 md:col-span-1 flex items-center gap-1">
                          <button
                            onClick={() => handleEdit(key)}
                            className={`p-1 md:p-1.5 rounded-md transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                              }`}
                            title="Edit"
                          >
                            <Edit size={12} className={`md:w-3.5 md:h-3.5 ${theme === 'light' ? 'text-gray-700' : 'text-white'}`} />
                          </button>
                          <button
                            onClick={() => handleDelete(key.id)}
                            disabled={deletingId === key.id}
                            className={`p-1 md:p-1.5 rounded-md transition-colors ${theme === 'light' ? 'hover:bg-gray-100' : 'hover:bg-white/10'
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                            title="Delete"
                          >
                            {deletingId === key.id ? (
                              <Loader2 size={12} className="animate-spin text-red-500 md:w-3.5 md:h-3.5" />
                            ) : (
                              <Trash2 size={12} className="text-red-500 md:w-3.5 md:h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* No Results */}
          {!isLoading && apiKeys.length > 0 && filteredKeys.length === 0 && (
            <div className="text-center py-16">
              <Search size={48} className={`mx-auto mb-4 ${theme === 'light' ? 'text-gray-300' : 'text-gray-700'}`} />
              <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                No API keys found matching "{searchQuery}"
              </p>
            </div>
          )}
        </div>
      )}

      {/* Add/Edit API Key Modal */}
      <AddAPIKeyModal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setSelectedProvider(null);
          setEditingKey(null);
        }}
        onSuccess={editingKey ? handleEditSuccess : handleAddSuccess}
        provider={selectedProvider || (editingKey ? getProviderById(editingKey.provider) : null)}
        existingKeys={apiKeys}
        editingKey={editingKey}
      />
    </div>
  );
};



// Projects Settings Component
const ProjectsSettings = () => {
  const { theme } = useThemeStore();

  const projectStats = [
    { label: 'Total Projects', value: '12', icon: FolderOpen, color: 'blue' },
    { label: 'Active Projects', value: '8', icon: BarChart3, color: 'green' },
    { label: 'Archived Projects', value: '4', icon: Database, color: 'gray' },
  ];

  return (
    <div className="space-y-6">
      {/* Project Statistics */}
      <div className="grid grid-cols-3 gap-4">
        {projectStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className={`glass-effect rounded-lg p-6 ${theme === 'light' ? 'bg-white' : ''}`}>
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${theme === 'light' ? 'bg-gray-100' : 'bg-white/10'
                  }`}>
                  <Icon size={20} className={theme === 'light' ? 'text-gray-900' : 'text-white'} />
                </div>
              </div>
              <p className={`text-2xl font-bold michroma mb-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                {stat.value}
              </p>
              <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                {stat.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Project Settings */}
      <div className={`glass-effect rounded-lg p-6 space-y-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <h3 className={`text-sm font-medium space-grotesk mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
          Project Settings
        </h3>

        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Auto-save projects
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              Automatically save project changes
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" defaultChecked />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
          </label>
        </div>
      </div>
    </div>
  );
};

// Notifications Settings Component
const NotificationsSettings = () => {
  const { theme } = useThemeStore();
  const { setNotificationSettings: setActivityNotificationSettings } = useActivityStore();
  const [settings, setSettings] = useState({
    modelDownloads: true,
    modelUpdates: true,
    systemAlerts: true,
    activityUpdates: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await UserSettingsService.getNotificationSettings();
      const safeData = {
        modelDownloads: !!data.modelDownloads,
        modelUpdates: !!data.modelUpdates,
        systemAlerts: !!data.systemAlerts,
        activityUpdates: !!data.activityUpdates,
      };
      setSettings(safeData);
      // Sync with activity store
      setActivityNotificationSettings(safeData);
    } catch (error: any) {
      console.error('Failed to load notification settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = async (key: keyof typeof settings) => {
    const newValue = !settings[key];
    const newSettings = { ...settings, [key]: newValue };

    setSettings(newSettings);
    setIsSaving(true);
    setMessage(null);

    try {
      await UserSettingsService.updateNotificationSettings({ [key]: newValue });

      // Update activity store immediately
      setActivityNotificationSettings({ [key]: newValue });

      setMessage({ type: 'success', text: 'Notification preferences updated!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || 'Failed to update settings' });
      // Revert on error
      setSettings(settings);
    } finally {
      setIsSaving(false);
    }
  };

  const notificationOptions = [
    {
      id: 'modelDownloads' as keyof typeof settings,
      label: 'Model Downloads',
      description: 'Get notified when model downloads start, complete, or fail'
    },
    {
      id: 'modelUpdates' as keyof typeof settings,
      label: 'Model Updates',
      description: 'Notifications about model updates and new versions'
    },
    {
      id: 'systemAlerts' as keyof typeof settings,
      label: 'System Alerts',
      description: 'Important system notifications and warnings'
    },
    {
      id: 'activityUpdates' as keyof typeof settings,
      label: 'Activity Updates',
      description: 'Updates about your recent activities and actions'
    },
  ];

  if (isLoading) {
    return (
      <div className={`glass-effect rounded-lg p-6 ${theme === 'light' ? 'bg-white' : ''}`}>
        <div className="flex items-center justify-center py-8">
          <Loader2 className={`w-6 h-6 animate-spin ${theme === 'light' ? 'text-gray-900' : 'text-white'}`} />
        </div>
      </div>
    );
  }

  return (
    <div className={`glass-effect rounded-lg p-6 space-y-6 ${theme === 'light' ? 'bg-white' : ''}`}>
      {message && (
        <div className={`p-3 rounded-lg ${message.type === 'success'
          ? theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'
          : theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'
          }`}>
          {message.text}
        </div>
      )}

      {notificationOptions.map((option) => (
        <div key={option.id} className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              {option.label}
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              {option.description}
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={settings[option.id]}
              onChange={() => handleToggle(option.id)}
              disabled={isSaving}
            />
            <div className={`w-11 h-6 rounded-full peer transition-colors ${settings[option.id]
              ? 'bg-blue-600'
              : theme === 'light' ? 'bg-gray-200' : 'bg-gray-700'
              } peer-focus:outline-none peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all ${isSaving ? 'opacity-50 cursor-not-allowed' : ''
              }`}></div>
          </label>
        </div>
      ))}
    </div>
  );
};

// Security Settings Component
const SecuritySettings = () => {
  const { theme } = useThemeStore();
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 2FA State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [showSetup2FA, setShowSetup2FA] = useState(false);
  const [qrCode, setQrCode] = useState<string>('');
  const [verificationCode, setVerificationCode] = useState('');
  const [isSettingUp2FA, setIsSettingUp2FA] = useState(false);
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);
  const [twoFactorMessage, setTwoFactorMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Disable 2FA State
  const [showDisable2FA, setShowDisable2FA] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableToken, setDisableToken] = useState('');
  const [isDisabling2FA, setIsDisabling2FA] = useState(false);

  useEffect(() => {
    loadSecuritySettings();
  }, []);

  const loadSecuritySettings = async () => {
    try {
      const settings = await UserSettingsService.getSecuritySettings();
      setTwoFactorEnabled(settings.twoFactorEnabled || false);
    } catch (error: any) {
      console.error('Failed to load security settings:', error);
    } finally {
      setIsLoadingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'Passwords do not match' });
      return;
    }

    if (passwords.newPassword.length < 8) {
      setPasswordMessage({ type: 'error', text: 'Password must be at least 8 characters' });
      return;
    }

    setIsChangingPassword(true);
    setPasswordMessage(null);

    try {
      await UserSettingsService.changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });

      setPasswordMessage({ type: 'success', text: 'Password changed successfully!' });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error: any) {
      setPasswordMessage({ type: 'error', text: error.message || 'Failed to change password' });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSetup2FA = async () => {
    setIsSettingUp2FA(true);
    setTwoFactorMessage(null);

    try {
      const setup = await UserSettingsService.setupTwoFactor();
      setQrCode(setup.qrCode);
      setShowSetup2FA(true);
    } catch (error: any) {
      setTwoFactorMessage({ type: 'error', text: error.message || 'Failed to setup 2FA' });
    } finally {
      setIsSettingUp2FA(false);
    }
  };

  const handleVerify2FA = async () => {
    if (verificationCode.length !== 6) {
      setTwoFactorMessage({ type: 'error', text: 'Verification code must be 6 digits' });
      return;
    }

    setIsVerifying2FA(true);
    setTwoFactorMessage(null);

    try {
      await UserSettingsService.verifyTwoFactor(verificationCode);

      setTwoFactorMessage({ type: 'success', text: '2FA enabled successfully!' });
      setTwoFactorEnabled(true);
      setShowSetup2FA(false);
      setVerificationCode('');
      setQrCode('');
    } catch (error: any) {
      setTwoFactorMessage({ type: 'error', text: error.message || 'Invalid verification code' });
    } finally {
      setIsVerifying2FA(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!disablePassword || disableToken.length !== 6) {
      setTwoFactorMessage({ type: 'error', text: 'Please provide password and verification code' });
      return;
    }

    setIsDisabling2FA(true);
    setTwoFactorMessage(null);

    try {
      await UserSettingsService.disableTwoFactor(disablePassword, disableToken);

      setTwoFactorMessage({ type: 'success', text: '2FA disabled successfully!' });
      setTwoFactorEnabled(false);
      setShowDisable2FA(false);
      setDisablePassword('');
      setDisableToken('');
    } catch (error: any) {
      setTwoFactorMessage({ type: 'error', text: error.message || 'Failed to disable 2FA' });
    } finally {
      setIsDisabling2FA(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Change Password */}
      <form onSubmit={handleChangePassword} className={`glass-effect rounded-lg p-6 space-y-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <h3 className={`text-sm font-medium space-grotesk mb-4 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
          Change Password
        </h3>

        {passwordMessage && (
          <div className={`p-3 rounded-lg ${passwordMessage.type === 'success'
            ? theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'
            : theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'
            }`}>
            {passwordMessage.text}
          </div>
        )}

        <div>
          <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            Current Password
          </label>
          <input
            type="password"
            value={passwords.currentPassword}
            onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            required
            className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
              ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
              : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
              } focus:outline-none`}
          />
        </div>

        <div>
          <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            New Password
          </label>
          <input
            type="password"
            value={passwords.newPassword}
            onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            required
            minLength={8}
            className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
              ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
              : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
              } focus:outline-none`}
          />
        </div>

        <div>
          <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
            }`}>
            Confirm New Password
          </label>
          <input
            type="password"
            value={passwords.confirmPassword}
            onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
            required
            minLength={8}
            className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
              ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
              : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
              } focus:outline-none`}
          />
        </div>

        <button
          type="submit"
          disabled={isChangingPassword}
          className={`px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
            ? 'bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400'
            : 'bg-white text-black hover:bg-gray-200 disabled:bg-gray-600'
            } disabled:cursor-not-allowed`}
        >
          {isChangingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      {/* Two-Factor Authentication */}
      <div className={`glass-effect rounded-lg p-6 space-y-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Two-Factor Authentication
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              Add an extra layer of security to your account
            </p>
          </div>
          {!isLoadingSettings && (
            <button
              onClick={() => {
                if (twoFactorEnabled) {
                  setShowDisable2FA(true);
                } else {
                  handleSetup2FA();
                }
              }}
              disabled={isSettingUp2FA}
              className={`px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${twoFactorEnabled
                ? theme === 'light'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-red-500 text-white hover:bg-red-600'
                : theme === 'light'
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-green-500 text-white hover:bg-green-600'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isSettingUp2FA ? 'Setting up...' : twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
            </button>
          )}
        </div>

        {twoFactorMessage && (
          <div className={`p-3 rounded-lg ${twoFactorMessage.type === 'success'
            ? theme === 'light' ? 'bg-green-100 text-green-800' : 'bg-green-900/30 text-green-400'
            : theme === 'light' ? 'bg-red-100 text-red-800' : 'bg-red-900/30 text-red-400'
            }`}>
            {twoFactorMessage.text}
          </div>
        )}

        {/* Setup 2FA Modal */}
        {showSetup2FA && (
          <div className="space-y-4 mt-4 p-4 border border-blue-500/30 rounded-lg">
            <h4 className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Scan QR Code
            </h4>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
              Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
            </p>

            {qrCode && (
              <div className="flex justify-center p-4 bg-white rounded-lg">
                <img src={qrCode} alt="2FA QR Code" className="w-48 h-48" />
              </div>
            )}

            <div>
              <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                Enter 6-digit code from your app
              </label>
              <input
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
                  ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
                  : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
                  } focus:outline-none`}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleVerify2FA}
                disabled={isVerifying2FA || verificationCode.length !== 6}
                className={`flex-1 px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
                  ? 'bg-green-600 text-white hover:bg-green-700 disabled:bg-gray-400'
                  : 'bg-green-500 text-white hover:bg-green-600 disabled:bg-gray-600'
                  } disabled:cursor-not-allowed`}
              >
                {isVerifying2FA ? 'Verifying...' : 'Verify & Enable'}
              </button>
              <button
                onClick={() => {
                  setShowSetup2FA(false);
                  setVerificationCode('');
                  setQrCode('');
                }}
                className={`px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
                  ? 'bg-gray-200 text-gray-900 hover:bg-gray-300'
                  : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Disable 2FA Modal */}
        {showDisable2FA && (
          <div className="space-y-4 mt-4 p-4 border border-red-500/30 rounded-lg">
            <h4 className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Disable Two-Factor Authentication
            </h4>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
              Enter your password and current 2FA code to disable two-factor authentication
            </p>

            <div>
              <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                Password
              </label>
              <input
                type="password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
                  ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
                  : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
                  } focus:outline-none`}
              />
            </div>

            <div>
              <label className={`block text-sm font-medium space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                6-digit code from your app
              </label>
              <input
                type="text"
                value={disableToken}
                onChange={(e) => setDisableToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className={`w-full px-4 py-2 rounded-lg space-grotesk text-sm transition-colors ${theme === 'light'
                  ? 'bg-gray-100 border border-gray-200 text-gray-900 focus:border-gray-400'
                  : 'bg-white/5 border border-white/10 text-white focus:border-white/20'
                  } focus:outline-none`}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleDisable2FA}
                disabled={isDisabling2FA || !disablePassword || disableToken.length !== 6}
                className={`flex-1 px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
                  ? 'bg-red-600 text-white hover:bg-red-700 disabled:bg-gray-400'
                  : 'bg-red-500 text-white hover:bg-red-600 disabled:bg-gray-600'
                  } disabled:cursor-not-allowed`}
              >
                {isDisabling2FA ? 'Disabling...' : 'Disable 2FA'}
              </button>
              <button
                onClick={() => {
                  setShowDisable2FA(false);
                  setDisablePassword('');
                  setDisableToken('');
                }}
                className={`px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
                  ? 'bg-gray-200 text-gray-900 hover:bg-gray-300'
                  : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// System Settings Component
const SystemSettings = ({
  metrics,
  systemInfo,
  isLoading,
  onRefresh
}: {
  metrics: any;
  systemInfo: SystemInfo | null;
  isLoading: boolean;
  onRefresh: () => void;
}) => {
  const { theme } = useThemeStore();

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatUptime = (uptime: number) => {
    const hours = Math.floor(uptime / 3600000);
    const minutes = Math.floor((uptime % 3600000) / 60000);
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="space-y-4">
      {/* Header with Refresh Button */}
      <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className={`text-lg font-semibold michroma ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              System Information
            </h3>
            <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
              Detailed system specifications and performance metrics
            </p>
          </div>
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg space-grotesk text-sm font-medium transition-colors ${theme === 'light'
              ? 'bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-400'
              : 'bg-white text-black hover:bg-gray-200 disabled:bg-gray-600'
              } disabled:cursor-not-allowed`}
          >
            {isLoading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Monitor size={16} />
            )}
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* System Resources */}
      <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <h4 className={`text-base font-semibold space-grotesk mb-3 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
          System Resources
        </h4>
        <HealthMetrics metrics={metrics} systemInfo={systemInfo} />
      </div>

      {/* System Information Grid */}
      {systemInfo && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Operating System */}
          <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
            <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
              }`}>
              <Monitor size={16} className="flex-shrink-0" />
              Operating System
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Name:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.os.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Version:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.os.version}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Platform:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.platform}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Architecture:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.arch}
                </span>
              </div>
            </div>
          </div>

          {/* CPU Information */}
          <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
            <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
              }`}>
              <BarChart3 size={16} className="flex-shrink-0" />
              CPU Information
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Model:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.cpu.model}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Cores:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.cpu.cores}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Speed:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.cpu.speed > 0 ? `${systemInfo.cpu.speed} MHz` : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Usage:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.cpu.usage > 0 ? `${systemInfo.cpu.usage.toFixed(1)}%` : 'Unknown'}
                </span>
              </div>
              {/* CPU Progress Bar */}
              {systemInfo.cpu.usage > 0 && (
                <div className="mt-2">
                  <div className={`w-full h-1 rounded-full ${theme === 'light' ? 'bg-gray-200' : 'bg-gray-700'}`}>
                    <div
                      className="h-1 rounded-full bg-red-500 transition-all duration-300"
                      style={{ width: `${Math.min(systemInfo.cpu.usage, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Memory Information */}
          <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
            <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
              }`}>
              <Database size={16} className="flex-shrink-0" />
              Memory Information
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Total:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.memory.total > 0 ? formatBytes(systemInfo.memory.total) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Used:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.memory.used > 0 ? formatBytes(systemInfo.memory.used) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Free:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.memory.free > 0 ? formatBytes(systemInfo.memory.free) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Usage:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.memory.usage > 0 ? `${systemInfo.memory.usage.toFixed(1)}%` : 'Unknown'}
                </span>
              </div>
              {/* Memory Progress Bar */}
              {systemInfo.memory.usage > 0 && (
                <div className="mt-2">
                  <div className={`w-full h-1 rounded-full ${theme === 'light' ? 'bg-gray-200' : 'bg-gray-700'}`}>
                    <div
                      className="h-1 rounded-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${Math.min(systemInfo.memory.usage, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Storage Information */}
          <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
            <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
              }`}>
              <FolderOpen size={16} className="flex-shrink-0" />
              Storage Information
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Total:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.storage.total > 0 ? formatBytes(systemInfo.storage.total) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Used:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.storage.used > 0 ? formatBytes(systemInfo.storage.used) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Free:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.storage.free > 0 ? formatBytes(systemInfo.storage.free) : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Usage:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.storage.usage > 0 ? `${systemInfo.storage.usage.toFixed(1)}%` : 'Unknown'}
                </span>
              </div>
              {/* Storage Progress Bar */}
              {systemInfo.storage.usage > 0 && (
                <div className="mt-2">
                  <div className={`w-full h-1 rounded-full ${theme === 'light' ? 'bg-gray-200' : 'bg-gray-700'}`}>
                    <div
                      className="h-1 rounded-full bg-green-500 transition-all duration-300"
                      style={{ width: `${Math.min(systemInfo.storage.usage, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Network Information */}
          <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
            <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
              }`}>
              <Bell size={16} />
              Network Information
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Hostname:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.hostname}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Interfaces:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {systemInfo.network.interfaces.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Uptime:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {formatUptime(systemInfo.uptime)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                  Last Updated:
                </span>
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  {new Date(systemInfo.timestamp).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* GPU Information (if available) */}
          {systemInfo.gpu && (
            <div className={`glass-effect rounded-lg p-4 ${theme === 'light' ? 'bg-white' : ''}`}>
              <h4 className={`text-sm font-semibold space-grotesk mb-3 flex items-center gap-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'
                }`}>
                <Monitor size={16} />
                GPU Information
              </h4>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Model:
                  </span>
                  <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {systemInfo.gpu.model}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Memory:
                  </span>
                  <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {formatBytes(systemInfo.gpu.memory)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Usage:
                  </span>
                  <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {systemInfo.gpu.usage > 0 ? `${systemInfo.gpu.usage.toFixed(1)}%` : 'Unknown'}
                  </span>
                </div>
                {/* GPU Progress Bar */}
                {systemInfo.gpu.usage > 0 && (
                  <div className="mt-2">
                    <div className={`w-full h-1 rounded-full ${theme === 'light' ? 'bg-gray-200' : 'bg-gray-700'}`}>
                      <div
                        className="h-1 rounded-full bg-purple-500 transition-all duration-300"
                        style={{ width: `${Math.min(systemInfo.gpu.usage, 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* System Preferences */}
      <div className={`glass-effect rounded-lg p-4 space-y-4 ${theme === 'light' ? 'bg-white' : ''}`}>
        <h4 className={`text-base font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
          System Preferences
        </h4>

        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Hardware Acceleration
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              Use GPU for faster processing
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" defaultChecked />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
          </label>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Auto-update
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              Automatically download and install updates
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" defaultChecked />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
          </label>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className={`text-sm font-medium space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              Telemetry
            </p>
            <p className={`text-xs space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
              Help improve OLAI by sending anonymous usage data
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
          </label>
        </div>
      </div>
    </div>
  );
};

