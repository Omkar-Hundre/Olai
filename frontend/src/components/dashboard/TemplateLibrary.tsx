import { motion } from 'framer-motion';
import { FileText, Users, Code, Image, MessageCircle, Database, Star, X } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';

interface TemplateLibraryProps {
  templates: any[];
  onClose: () => void;
}

export const TemplateLibrary = ({ templates, onClose }: TemplateLibraryProps) => {
  const { theme } = useThemeStore();
  if (!templates) return null;

  const getIcon = (icon: string) => {
    switch (icon) {
      case 'file-text':
        return FileText;
      case 'users':
        return Users;
      case 'code':
        return Code;
      case 'image':
        return Image;
      case 'message-circle':
        return MessageCircle;
      case 'database':
        return Database;
      default:
        return FileText;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="glass-effect rounded-lg p-5 overflow-hidden"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className={`text-base font-semibold space-grotesk ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>Template Library</h3>
        <button
          onClick={onClose}
          className={`p-1 rounded transition-colors ${theme === 'light' ? 'hover:bg-gray-200' : 'hover:bg-white/10'}`}
        >
          <X size={16} className={theme === 'light' ? 'text-gray-600' : 'text-gray-400'} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {templates.map((template, index) => {
          const Icon = getIcon(template.icon);
          return (
            <motion.div
              key={template.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className={`rounded-lg p-4 transition-all cursor-pointer group border ${theme === 'light'
                  ? 'bg-gray-100 hover:bg-gray-200 border-gray-300 hover:border-gray-400'
                  : 'bg-white/5 hover:bg-white/8 border-white/15 hover:border-white/25'
                }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className={`p-2 rounded-lg ${theme === 'light' ? 'bg-gray-200' : 'bg-white/10'}`}>
                  <Icon size={18} className={theme === 'light' ? 'text-gray-700' : 'text-white'} />
                </div>
                {template.popular && (
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-yellow-500/20 rounded text-yellow-400">
                    <Star size={10} className="fill-current" />
                    <span className="text-xs space-grotesk">Popular</span>
                  </div>
                )}
              </div>
              <h4 className={`text-sm font-medium space-grotesk mb-1 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                {template.name}
              </h4>
              <p className={`text-xs space-grotesk mb-2 ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                {template.description}
              </p>
              <span className={`text-xs px-2 py-1 rounded space-grotesk ${theme === 'light'
                  ? 'bg-gray-200 text-gray-700'
                  : 'bg-white/10 text-gray-300'
                }`}>
                {template.category}
              </span>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

