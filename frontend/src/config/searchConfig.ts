import {
  Zap,
  Sparkles,
  FolderOpen,
  Workflow,
  Database,
  Settings,
  HelpCircle,
  LogOut,
  Moon,
  Bell,
  User,
  Layers,
  Box,
  Eye,
  Type,
  Home,
  FileText,
  Search as SearchIcon,
  Play as PlayIcon,
  Key,
  Cpu,
  Globe,
  Mic,
  Volume2 as Volume2Icon,
  Image,
  Video,
  Download,
  BarChart,
  MessageSquare,
  Repeat,
  Shield,
  BookOpen,
  Command,
  Activity as ActivityIcon,
  Compass,
} from 'lucide-react';

export interface SearchAction {
  id: string;
  title: string;
  description: string;
  icon: any;
  category: string;
  keywords: string[];
  action: () => void;
  shortcut?: string;
  badge?: string;
  isNew?: boolean;
  isPro?: boolean;
}

export interface SearchCategory {
  id: string;
  title: string;
  icon: any;
  priority: number;
}

// Search categories with priority (lower number = higher priority)
export const searchCategories: SearchCategory[] = [
  { id: 'quick-actions', title: 'Quick Actions', icon: Zap, priority: 1 },
  { id: 'navigation', title: 'Navigation', icon: Compass, priority: 2 },
  { id: 'ai-features', title: 'AI Features', icon: Sparkles, priority: 3 },
  { id: 'workflows', title: 'Workflows', icon: Workflow, priority: 4 },
  { id: 'projects', title: 'Projects', icon: FolderOpen, priority: 5 },
  { id: 'models', title: 'Models', icon: Database, priority: 6 },
  { id: 'integrations', title: 'Integrations', icon: Layers, priority: 7 },
  { id: 'plugins', title: 'Plugins', icon: Box, priority: 8 },
  { id: 'system', title: 'System', icon: Cpu, priority: 9 },
  { id: 'settings', title: 'Settings', icon: Settings, priority: 10 },
  { id: 'appearance', title: 'Appearance', icon: Eye, priority: 11 },
  { id: 'account', title: 'Account', icon: User, priority: 12 },
  { id: 'help', title: 'Help & Support', icon: HelpCircle, priority: 13 },
];

// This function will be populated with actual actions from the app
export const getSearchActions = (context: {
  toggleTheme: () => void;
  logout: () => void;
  navigate: (path: string) => void;
  showActivityFeed: () => void;
  // Add more context as needed
}): SearchAction[] => {
  return [
    // Quick Actions
    {
      id: 'search-models',
      title: 'Search AI Models',
      description: 'Search and download models from Hugging Face',
      icon: SearchIcon,
      category: 'quick-actions',
      keywords: ['search', 'models', 'huggingface', 'ai', 'download', 'find'],
      action: () => context.navigate('/dashboard?tab=models'),
      shortcut: '⌘M',
      isNew: true,
    },
    {
      id: 'test-playground',
      title: 'Test in Playground',
      description: 'Test AI models and API services',
      icon: PlayIcon,
      category: 'quick-actions',
      keywords: ['test', 'playground', 'try', 'run', 'inference', 'ai'],
      action: () => context.navigate('/playground'),
      shortcut: '⌘P',
      isNew: true,
    },
    {
      id: 'add-api-key',
      title: 'Add API Key',
      description: 'Connect a new AI service provider',
      icon: Key,
      category: 'quick-actions',
      keywords: ['add', 'api', 'key', 'connect', 'service', 'provider', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
      shortcut: '⌘K',
    },
    {
      id: 'view-activity',
      title: 'View Activity Feed',
      description: 'See recent downloads and activities',
      icon: Bell,
      category: 'quick-actions',
      keywords: ['activity', 'feed', 'notifications', 'updates', 'recent', 'downloads'],
      action: () => context.showActivityFeed(),
      shortcut: '⌘⇧A',
    },
    {
      id: 'system-info',
      title: 'View System Information',
      description: 'Check CPU, RAM, GPU, and storage metrics',
      icon: Cpu,
      category: 'quick-actions',
      keywords: ['system', 'info', 'metrics', 'cpu', 'ram', 'gpu', 'storage', 'hardware'],
      action: () => context.navigate('/settings?tab=system'),
    },

    // Navigation
    {
      id: 'nav-home',
      title: 'Go to Dashboard',
      description: 'Navigate to main dashboard',
      icon: Home,
      category: 'navigation',
      keywords: ['home', 'dashboard', 'main', 'overview'],
      action: () => context.navigate('/dashboard'),
    },
    {
      id: 'nav-playground',
      title: 'Go to Playground',
      description: 'Test AI models and API services',
      icon: Sparkles,
      category: 'navigation',
      keywords: ['playground', 'test', 'try', 'experiment', 'ai', 'models', 'inference'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'nav-settings',
      title: 'Go to Settings',
      description: 'Manage API keys and preferences',
      icon: Settings,
      category: 'navigation',
      keywords: ['settings', 'preferences', 'configuration', 'options', 'api', 'keys'],
      action: () => context.navigate('/settings'),
    },

    // AI Features
    {
      id: 'huggingface-search',
      title: 'Search Hugging Face Models',
      description: 'Search and download AI models from Hugging Face',
      icon: SearchIcon,
      category: 'ai-features',
      keywords: ['huggingface', 'search', 'models', 'download', 'ai', 'ml', 'transformers'],
      action: () => context.navigate('/dashboard?tab=models'),
      isNew: true,
    },
    {
      id: 'universal-inference',
      title: 'Universal Model Inference',
      description: 'Run ANY Hugging Face model automatically',
      icon: Zap,
      category: 'ai-features',
      keywords: ['inference', 'run', 'model', 'universal', 'automatic', 'ai', 'execute'],
      action: () => context.navigate('/playground'),
      badge: 'Universal',
      isNew: true,
    },
    {
      id: 'text-generation',
      title: 'Text Generation',
      description: 'Generate text with GPT, LLaMA, Mistral models',
      icon: Type,
      category: 'ai-features',
      keywords: ['text', 'generation', 'gpt', 'llama', 'mistral', 'language', 'model'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'translation',
      title: 'Translation',
      description: 'Translate text between languages',
      icon: Globe,
      category: 'ai-features',
      keywords: ['translation', 'translate', 'language', 't5', 'marian', 'nllb'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'speech-to-text',
      title: 'Speech to Text',
      description: 'Convert audio to text with Whisper',
      icon: Mic,
      category: 'ai-features',
      keywords: ['speech', 'audio', 'transcription', 'whisper', 'stt', 'voice'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'text-to-speech',
      title: 'Text to Speech',
      description: 'Convert text to natural speech',
      icon: Volume2Icon,
      category: 'ai-features',
      keywords: ['text', 'speech', 'tts', 'voice', 'audio', 'kokoro'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'image-to-text',
      title: 'Image to Text',
      description: 'Describe images with CLIP, BLIP, Vision models',
      icon: Image,
      category: 'ai-features',
      keywords: ['image', 'vision', 'caption', 'describe', 'clip', 'blip', 'ocr'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'video-processing',
      title: 'Video Processing',
      description: 'Process and analyze video content',
      icon: Video,
      category: 'ai-features',
      keywords: ['video', 'processing', 'analysis', 'frames', 'ai'],
      action: () => context.navigate('/playground'),
    },
    {
      id: 'summarization',
      title: 'Text Summarization',
      description: 'Summarize long documents automatically',
      icon: FileText,
      category: 'ai-features',
      keywords: ['summarization', 'summary', 'summarize', 'pegasus', 'bart'],
      action: () => context.navigate('/playground'),
    },

    // Models
    {
      id: 'downloaded-models',
      title: 'View Downloaded Models',
      description: 'See all locally downloaded AI models',
      icon: Download,
      category: 'models',
      keywords: ['downloaded', 'models', 'local', 'saved', 'installed'],
      action: () => context.navigate('/dashboard?tab=models'),
    },
    {
      id: 'model-usage',
      title: 'Model Usage Statistics',
      description: 'View model usage count and last used time',
      icon: BarChart,
      category: 'models',
      keywords: ['usage', 'statistics', 'stats', 'metrics', 'count'],
      action: () => context.navigate('/dashboard?tab=models'),
    },
    {
      id: 'gpu-acceleration',
      title: 'GPU Acceleration',
      description: 'Automatic GPU/CPU selection for inference',
      icon: Zap,
      category: 'models',
      keywords: ['gpu', 'cuda', 'acceleration', 'performance', 'speed'],
      action: () => context.navigate('/playground'),
      badge: 'Auto',
    },

    // Integrations
    {
      id: 'google-gemini',
      title: 'Google Gemini',
      description: 'Connect Google Gemini API',
      icon: Sparkles,
      category: 'integrations',
      keywords: ['google', 'gemini', 'api', 'ai', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'openai',
      title: 'OpenAI',
      description: 'Connect OpenAI GPT models',
      icon: Zap,
      category: 'integrations',
      keywords: ['openai', 'gpt', 'chatgpt', 'api', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'anthropic',
      title: 'Anthropic Claude',
      description: 'Connect Anthropic Claude API',
      icon: MessageSquare,
      category: 'integrations',
      keywords: ['anthropic', 'claude', 'api', 'ai', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'cohere',
      title: 'Cohere',
      description: 'Connect Cohere language models',
      icon: Type,
      category: 'integrations',
      keywords: ['cohere', 'api', 'language', 'model', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'mistral',
      title: 'Mistral AI',
      description: 'Connect Mistral AI models',
      icon: Zap,
      category: 'integrations',
      keywords: ['mistral', 'api', 'ai', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'stability-ai',
      title: 'Stability AI',
      description: 'Connect Stable Diffusion API',
      icon: Image,
      category: 'integrations',
      keywords: ['stability', 'stable', 'diffusion', 'image', 'generation'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'elevenlabs',
      title: 'ElevenLabs',
      description: 'Connect ElevenLabs voice synthesis',
      icon: Volume2Icon,
      category: 'integrations',
      keywords: ['elevenlabs', 'voice', 'speech', 'tts', 'audio'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'replicate',
      title: 'Replicate',
      description: 'Connect Replicate AI models',
      icon: Repeat,
      category: 'integrations',
      keywords: ['replicate', 'api', 'models', 'integration'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },

    // System
    {
      id: 'system-metrics',
      title: 'System Metrics',
      description: 'View real-time CPU, RAM, GPU, Storage',
      icon: Cpu,
      category: 'system',
      keywords: ['system', 'metrics', 'cpu', 'ram', 'gpu', 'storage', 'hardware'],
      action: () => context.navigate('/settings?tab=system'),
    },
    {
      id: 'download-progress',
      title: 'Download Progress',
      description: 'Track model download progress',
      icon: Download,
      category: 'system',
      keywords: ['download', 'progress', 'status', 'tracking'],
      action: () => context.showActivityFeed(),
    },
    {
      id: 'activity-log',
      title: 'Activity Log',
      description: 'View all system activities and events',
      icon: ActivityIcon,
      category: 'system',
      keywords: ['activity', 'log', 'history', 'events', 'actions'],
      action: () => context.showActivityFeed(),
    },

    // Settings
    {
      id: 'api-keys',
      title: 'Manage API Keys',
      description: 'Add, edit, or delete API keys',
      icon: Key,
      category: 'settings',
      keywords: ['api', 'keys', 'manage', 'add', 'edit', 'delete', 'security'],
      action: () => context.navigate('/settings?tab=api-keys'),
    },
    {
      id: 'encryption',
      title: 'API Key Encryption',
      description: 'AES-256-GCM encrypted storage',
      icon: Shield,
      category: 'settings',
      keywords: ['encryption', 'security', 'aes', 'secure', 'protection'],
      action: () => context.navigate('/settings?tab=api-keys'),
      badge: 'Secure',
    },

    // Appearance
    {
      id: 'toggle-theme',
      title: 'Toggle Theme',
      description: 'Switch between light and dark mode',
      icon: Moon,
      category: 'appearance',
      keywords: ['theme', 'dark', 'light', 'mode', 'appearance', 'color'],
      action: () => context.toggleTheme(),
      shortcut: '⌘⇧L',
    },

    // Account
    {
      id: 'profile-settings',
      title: 'Profile Settings',
      description: 'Manage your profile information',
      icon: User,
      category: 'account',
      keywords: ['profile', 'account', 'user', 'personal', 'info'],
      action: () => context.navigate('/settings?tab=profile'),
    },
    {
      id: 'logout',
      title: 'Logout',
      description: 'Sign out of your account',
      icon: LogOut,
      category: 'account',
      keywords: ['logout', 'sign out', 'exit', 'leave'],
      action: () => context.logout(),
      shortcut: '⌘⇧Q',
    },

    // Help & Support
    {
      id: 'help-docs',
      title: 'Documentation',
      description: 'View help documentation',
      icon: BookOpen,
      category: 'help',
      keywords: ['help', 'docs', 'documentation', 'guide', 'manual'],
      action: () => window.open('https://docs.olai.dev', '_blank'),
    },
    {
      id: 'help-shortcuts',
      title: 'Keyboard Shortcuts',
      description: 'View all keyboard shortcuts',
      icon: Command,
      category: 'help',
      keywords: ['shortcuts', 'keyboard', 'hotkeys', 'commands'],
      action: () => context.navigate('/shortcuts'),
      shortcut: '⌘/',
    },
    {
      id: 'help-feedback',
      title: 'Send Feedback',
      description: 'Share your thoughts with us',
      icon: MessageSquare,
      category: 'help',
      keywords: ['feedback', 'suggestions', 'report', 'bug', 'feature'],
      action: () => context.navigate('/feedback'),
    },
  ];
};

// Search function with fuzzy matching
export const searchActions = (query: string, actions: SearchAction[]): SearchAction[] => {
  if (!query.trim()) {
    return actions;
  }

  const lowerQuery = query.toLowerCase();
  const words = lowerQuery.split(' ').filter(w => w.length > 0);

  return actions
    .map(action => {
      let score = 0;

      // Exact title match (highest priority)
      if (action.title.toLowerCase() === lowerQuery) {
        score += 100;
      }

      // Title starts with query
      if (action.title.toLowerCase().startsWith(lowerQuery)) {
        score += 50;
      }

      // Title contains query
      if (action.title.toLowerCase().includes(lowerQuery)) {
        score += 30;
      }

      // Description contains query
      if (action.description.toLowerCase().includes(lowerQuery)) {
        score += 20;
      }

      // Keywords match
      action.keywords.forEach(keyword => {
        if (keyword === lowerQuery) {
          score += 40;
        } else if (keyword.startsWith(lowerQuery)) {
          score += 25;
        } else if (keyword.includes(lowerQuery)) {
          score += 15;
        }
      });

      // Multi-word matching
      words.forEach(word => {
        if (action.title.toLowerCase().includes(word)) {
          score += 10;
        }
        if (action.description.toLowerCase().includes(word)) {
          score += 5;
        }
        action.keywords.forEach(keyword => {
          if (keyword.includes(word)) {
            score += 8;
          }
        });
      });

      return { ...action, score };
    })
    .filter(action => action.score > 0)
    .sort((a, b) => b.score - a.score);
};

// Helper to get category by id
export const getCategoryById = (id: string): SearchCategory | undefined => {
  return searchCategories.find(cat => cat.id === id);
};

// Helper to group actions by category
export const groupActionsByCategory = (actions: SearchAction[]): Record<string, SearchAction[]> => {
  return actions.reduce((acc, action) => {
    if (!acc[action.category]) {
      acc[action.category] = [];
    }
    acc[action.category].push(action);
    return acc;
  }, {} as Record<string, SearchAction[]>);
};

