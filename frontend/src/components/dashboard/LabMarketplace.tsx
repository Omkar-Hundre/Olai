import { motion } from 'framer-motion';
import { FlaskConical, ShoppingBag, ArrowRight, Sparkles, Package, Users, TrendingUp } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';

export const LabMarketplace = () => {
  const { theme } = useThemeStore();
  return (
    <div className="space-y-4">
      {/* Lab */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className={`glass-effect rounded-lg p-6 transition-all cursor-pointer group ${
          theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/10'
        }`}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-lg flex-shrink-0 ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`}>
              <FlaskConical size={24} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  OLAI Lab
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-medium space-grotesk ${
                  theme === 'light' ? 'bg-gray-200 text-gray-600' : 'bg-white/10 text-gray-400'
                }`}>
                  Beta
                </span>
              </div>
              <p className={`text-xs space-grotesk mb-3 leading-relaxed ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                Experiment with cutting-edge AI models, test experimental features, and access early releases before they go mainstream. Perfect for developers and researchers pushing boundaries.
              </p>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={12} className={theme === 'light' ? 'text-gray-600' : 'text-gray-600'} />
                  <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>12 Experiments</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <TrendingUp size={12} className={theme === 'light' ? 'text-gray-600' : 'text-gray-600'} />
                  <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>Early Access</span>
                </div>
              </div>
            </div>
          </div>
          <button className={`flex items-center gap-2 px-3 py-1.5 border rounded-lg transition-colors ${
            theme === 'light' 
              ? 'bg-gray-200 hover:bg-gray-300 border-gray-300' 
              : 'bg-white/5 hover:bg-white/10 border-white/10'
          }`}>
            <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-700' : 'text-white'}`}>Explore Lab</span>
            <ArrowRight size={14} className={`${theme === 'light' ? 'text-gray-700' : 'text-white'} group-hover:translate-x-0.5 transition-transform`} />
          </button>
        </div>
      </motion.div>

      {/* Marketplace */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className={`glass-effect rounded-lg p-6 transition-all cursor-pointer group ${
          theme === 'light' ? 'hover:bg-gray-50' : 'hover:bg-white/10'
        }`}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-lg flex-shrink-0 ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`}>
              <ShoppingBag size={24} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h3 className={`text-sm font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Marketplace
                </h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-medium space-grotesk ${
                  theme === 'light' ? 'bg-gray-200 text-gray-600' : 'bg-white/10 text-gray-400'
                }`}>
                  New
                </span>
              </div>
              <p className={`text-xs space-grotesk mb-3 leading-relaxed ${theme === 'light' ? 'text-gray-600' : 'text-gray-500'}`}>
                Discover and install plugins, workflow templates, and integrations built by the community. Extend OLAI's capabilities with pre-built solutions for common AI tasks.
              </p>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <Package size={12} className={theme === 'light' ? 'text-gray-600' : 'text-gray-600'} />
                  <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>500+ Extensions</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Users size={12} className={theme === 'light' ? 'text-gray-600' : 'text-gray-600'} />
                  <span className={`text-[10px] space-grotesk ${theme === 'light' ? 'text-gray-600' : 'text-gray-600'}`}>Community Driven</span>
                </div>
              </div>
            </div>
          </div>
          <button className={`flex items-center gap-2 px-3 py-1.5 border rounded-lg transition-colors ${
            theme === 'light' 
              ? 'bg-gray-200 hover:bg-gray-300 border-gray-300' 
              : 'bg-white/5 hover:bg-white/10 border-white/10'
          }`}>
            <span className={`text-xs space-grotesk font-medium ${theme === 'light' ? 'text-gray-700' : 'text-white'}`}>Browse Store</span>
            <ArrowRight size={14} className={`${theme === 'light' ? 'text-gray-700' : 'text-white'} group-hover:translate-x-0.5 transition-transform`} />
          </button>
        </div>
      </motion.div>
    </div>
  );
};

