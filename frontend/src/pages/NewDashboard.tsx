import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { 
  ChevronDown, 
  Sparkles, Plus, Code, Zap, Loader2
} from 'lucide-react';
import { api } from '@/lib/axios';
import { useAuthStore } from '@/store/authStore';
import { useThemeStore } from '@/store/themeStore';
import { DashboardService } from '@/services/dashboard.service';
import { Navbar } from '@/components/dashboard/Navbar';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { TemplateLibrary } from '@/components/dashboard/TemplateLibrary';
import { LabMarketplace } from '@/components/dashboard/LabMarketplace';
import { ProjectCreationView } from '../components/dashboard/ProjectCreationView';
import { StatusBar } from '@/components/dashboard/StatusBar';
import { Models } from '@/pages/Models';

export const NewDashboard = () => {
  const { user } = useAuthStore();
  const { theme } = useThemeStore();
  const [searchParams] = useSearchParams();
  const [showTemplates, setShowTemplates] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [fetchingProject, setFetchingProject] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Handle URL parameters for tab navigation
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['models', 'integrations', 'plugins'].includes(tab)) {
      setActiveTab(tab);
    } else {
      setActiveTab('home');
    }
  }, [searchParams]);

  // Apply theme to body element
  useEffect(() => {
    if (theme === 'light') {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
  }, [theme]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await DashboardService.getAllDashboardData();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openProject = async (projectId: string) => {
    try {
      setFetchingProject(true);
      const response = await api.get(`/api/projects/${projectId}`);
      setSelectedProject(response.data.project);
      setIsCreatingProject(true);
    } catch (error) {
      console.error('Failed to open project:', error);
    } finally {
      setFetchingProject(false);
    }
  };

  if (loading) {
    return (
      <div className={`h-screen ${theme === 'light' ? 'bg-gray-50' : 'bg-[#050608]'} flex items-center justify-center`}>
        <div className="text-center">
          <Loader2 className={`w-8 h-8 ${theme === 'light' ? 'text-gray-700' : 'text-white'} animate-spin mx-auto mb-3`} />
          <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-screen ${theme === 'light' ? 'bg-gray-50' : 'bg-[#050608]'} flex flex-col overflow-hidden`}>
      <AnimatePresence mode="wait">
        {isCreatingProject ? (
          <motion.div
            key="creation-view"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1"
          >
            <ProjectCreationView 
              initialProject={selectedProject}
              onBack={() => {
                setIsCreatingProject(false);
                setSelectedProject(null);
                loadDashboardData();
              }} 
            />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard-view"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Navbar with maximum z-index to ensure it's always on top */}
            <div className="relative z-[100000]">
              <Navbar user={user} />
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-hidden flex">
              {/* Collapsible Sidebar */}
              <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

              {/* Center Content */}
              <div className="flex-1 overflow-y-auto px-8 py-8 space-y-10">
          {/* Models Tab Content */}
          {activeTab === 'models' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Models />
            </motion.div>
          )}

          {/* Home Tab Content */}
          {activeTab === 'home' && (
            <>
              {/* Start Workflow Section */}
              <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-semibold space-grotesk transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                Start a Workflow
              </h2>
              <button
                onClick={() => setShowTemplates(!showTemplates)}
                className={`flex items-center gap-2 px-3 py-1.5 border rounded-lg transition-colors ${
                  theme === 'light' 
                    ? 'bg-white hover:bg-gray-50 border-gray-200' 
                    : 'bg-white/5 hover:bg-white/10 border-white/10'
                }`}
              >
                <Sparkles size={14} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-700' : 'text-white'}`}>Template Library</span>
                <ChevronDown
                  size={14}
                  className={`${theme === 'light' ? 'text-gray-700' : 'text-white'} transition-transform ${showTemplates ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {/* Template Library (Expandable) */}
            <AnimatePresence>
              {showTemplates && (
                <TemplateLibrary
                  templates={dashboardData?.templates}
                  onClose={() => setShowTemplates(false)}
                />
              )}
            </AnimatePresence>

            {/* Template Cards Grid */}
            <div className="grid grid-cols-4 gap-4">
              {/* New Project Card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0 }}
                onClick={() => setIsCreatingProject(true)}
                className={`glass-effect rounded-lg p-6 transition-all cursor-pointer group flex flex-col items-center justify-center min-h-[240px] relative overflow-hidden ${
                  theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/10'
                }`}
              >
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-3 group-hover:scale-105 transition-all ${
                  theme === 'light' ? 'bg-gray-200 group-hover:bg-gray-300' : 'bg-white/10 group-hover:bg-white/15'
                }`}>
                  <Plus size={24} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                </div>
                <h4 className={`text-sm font-medium space-grotesk text-center ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  New Project
                </h4>
                <p className={`text-xs space-grotesk text-center mt-1 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                  Start from scratch
                </p>
              </motion.div>

              {/* Template Cards */}
              {dashboardData?.templates?.slice(0, 3).map((template: any, index: number) => (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: (index + 1) * 0.05 }}
                  className={`glass-effect rounded-lg p-5 transition-all cursor-pointer group relative overflow-hidden min-h-[180px] flex flex-col ${
                    theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/8'
                  }`}
                >
                  {template.popular && (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 bg-yellow-500/20 rounded-full">
                      <Sparkles size={10} className="text-yellow-400 fill-yellow-400" />
                      <span className="text-[10px] text-yellow-400 font-medium">Popular</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-2 rounded-lg ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`}>
                      <Sparkles size={16} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                    </div>
                  </div>
                  <h4 className={`text-sm font-medium space-grotesk mb-2 line-clamp-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    {template.name}
                  </h4>
                  <p className={`text-xs space-grotesk mb-3 line-clamp-2 flex-1 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                    {template.description}
                  </p>
                  <div className="flex items-center justify-between mt-auto">
                    <span className={`text-[10px] space-grotesk px-2 py-0.5 rounded ${
                      theme === 'light' ? 'text-gray-600 bg-gray-200' : 'text-gray-600 bg-white/5'
                    }`}>
                      {template.category}
                    </span>
                    <button className={`text-xs font-medium space-grotesk opacity-0 group-hover:opacity-100 transition-opacity ${
                      theme === 'light' ? 'text-gray-700 hover:text-gray-900' : 'text-white hover:text-gray-300'
                    }`}>
                      Use
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Section Divider */}
          <div className={`border-t transition-colors duration-600 ease-in-out ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}></div>

            {/* Recent Work Section */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className={`text-sm font-semibold space-grotesk transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Recent Work
                </h3>
              </div>

              <div className="grid grid-cols-4 gap-4">
                {/* New Project Card */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={() => setIsCreatingProject(true)}
                  className={`glass-effect rounded-lg p-6 transition-all cursor-pointer group flex flex-col items-center justify-center min-h-[240px] relative overflow-hidden ${
                    theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/10'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-3 group-hover:scale-105 transition-all ${
                    theme === 'light' ? 'bg-gray-200 group-hover:bg-gray-300' : 'bg-white/10 group-hover:bg-white/15'
                  }`}>
                    <Plus size={24} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                  </div>
                  <h4 className={`text-sm font-medium space-grotesk text-center ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    New Project
                  </h4>
                  <p className={`text-xs space-grotesk text-center mt-1 ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                    Start from scratch
                  </p>
                </motion.div>

                {/* Real Recent Projects */}
                {dashboardData?.recentProjects?.map((project: any, index: number) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: (index + 1) * 0.05 }}
                    onClick={() => openProject(project.id)}
                    className={`glass-effect rounded-lg p-6 transition-all cursor-pointer group relative overflow-hidden min-h-[240px] flex flex-col ${
                      theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className={`p-2 rounded-lg ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`}>
                        <Code size={20} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                      </div>
                      <div className={`text-[10px] space-grotesk px-2 py-1 rounded bg-white/5 border border-white/10 ${
                        theme === 'light' ? 'text-gray-600' : 'text-gray-400'
                      }`}>
                        {project.status === 'active' ? 'Active' : project.status}
                      </div>
                    </div>
                    
                    <h3 className={`text-sm font-bold michroma truncate mb-2 ${
                      theme === 'light' ? 'text-gray-900' : 'text-white'
                    }`}>
                      {project.title}
                    </h3>
                    
                    <p className={`text-xs space-grotesk line-clamp-3 mb-4 flex-1 ${
                      theme === 'light' ? 'text-gray-600' : 'text-gray-500'
                    }`}>
                      {project.description}
                    </p>

                    <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/5">
                      <span className={`text-[10px] space-grotesk ${
                        theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                      }`}>
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </span>
                      <button className={`text-xs font-medium space-grotesk text-blue-400 hover:text-blue-300 transition-colors`}>
                        Open Lab
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

              {/* Section Divider */}
              <div className={`border-t transition-colors duration-600 ease-in-out ${theme === 'light' ? 'border-gray-200' : 'border-white/10'}`}></div>

              {/* Lab & Marketplace */}
              <LabMarketplace />
            </>
          )}

          {/* Integrations Tab Content */}
          {activeTab === 'integrations' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className={`text-2xl font-bold michroma transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    Integrations
                  </h2>
                  <p className={`text-sm space-grotesk mt-1 transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Connect and manage your third-party services
                  </p>
                </div>
              </div>

              <div className={`glass-effect rounded-lg p-6 ${theme === 'light' ? 'bg-white' : ''}`}>
                <div className="text-center py-12">
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                    theme === 'light' ? 'bg-gray-100' : 'bg-white/10'
                  }`}>
                    <Code size={32} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
                  </div>
                  <h3 className={`text-lg font-semibold space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    Integrations Coming Soon
                  </h3>
                  <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Connect with popular services and APIs to enhance your workflow
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Plugins Tab Content */}
          {activeTab === 'plugins' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className={`text-2xl font-bold michroma transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    Plugins
                  </h2>
                  <p className={`text-sm space-grotesk mt-1 transition-colors duration-600 ease-in-out ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Extend functionality with custom plugins and extensions
                  </p>
                </div>
              </div>

              <div className={`glass-effect rounded-lg p-6 ${theme === 'light' ? 'bg-white' : ''}`}>
                <div className="text-center py-12">
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                    theme === 'light' ? 'bg-gray-100' : 'bg-white/10'
                  }`}>
                    <Zap size={32} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
                  </div>
                  <h3 className={`text-lg font-semibold space-grotesk mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    Plugin Marketplace Coming Soon
                  </h3>
                  <p className={`text-sm space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                    Discover and install plugins to customize your OLAI experience
                  </p>
                </div>
              </div>
            </motion.div>
          )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {fetchingProject && (
        <div className="fixed inset-0 z-[200000] bg-black/40 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white/10 p-6 rounded-2xl flex flex-col items-center border border-white/20">
            <Loader2 className="w-10 h-10 text-white animate-spin mb-4" />
            <p className="text-white michroma text-xs">Fetching Project...</p>
          </div>
        </div>
      )}

      <StatusBar status={dashboardData?.systemStatus} />
    </div>
  );
};

