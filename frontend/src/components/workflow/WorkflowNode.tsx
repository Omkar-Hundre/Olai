import { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Sparkles, Loader2, CheckCircle, AlertCircle, Cpu, Cloud } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { NODE_REGISTRY } from '@/config/nodeRegistry';

export interface MediaFile {
  id?: string;
  name: string;
  type: 'image' | 'audio' | 'video' | 'document' | 'other';
  url?: string;
  size: number;
  mimeType?: string;
  thumbnail?: string;
  duration?: number;
  dimensions?: { width: number; height: number };
  serverUrl?: string;
  filePath?: string;
  base64?: string;
  lastModified?: number;
}

export interface WorkflowNodeData {
  label: string;
  type: 'local' | 'api';
  task: string;
  provider?: string;
  status?: 'idle' | 'running' | 'success' | 'error';
  error?: string;

  // Multi-modal input/output support
  input?: {
    text?: string;
    files?: MediaFile[];
    data?: any;
  };

  output?: {
    text?: string;
    files?: MediaFile[];
    data?: any;
    format?: 'text' | 'image' | 'audio' | 'video' | 'document' | 'json' | 'csv' | 'other';
    isLoop?: boolean;
    items?: any[];
    total?: number;
  };

  // Legacy support for backward compatibility
  inputText?: string;
  outputText?: string;

  modelId: string;
  apiKeyId?: string;
  databaseId?: string;

  // Enhanced settings for different model types
  settings?: {
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    width?: number;
    height?: number;
    style?: string;
    quality?: 'standard' | 'hd';
    voice?: string;
    speed?: number;
    pitch?: number;
    duration?: number;
    fps?: number;
    resolution?: string;
    seed?: number;
    steps?: number;
    guidance?: number;
    [key: string]: any; // Allow dynamic settings from registry
  };

  // Input/output type constraints
  supportedInputTypes?: string[];
  persistState?: boolean;
  receiveConfig?: boolean;

  // Loop tracking
  currentIndex?: number;
  totalIterations?: number;
}

const WorkflowNode = ({ data, selected }: NodeProps<WorkflowNodeData>) => {
  const { theme } = useThemeStore();

  const getTaskIcon = (task: string) => {
    if (task.includes('image')) return '🖼️';
    if (task.includes('audio') || task.includes('speech')) return '🎵';
    if (task.includes('video')) return '🎬';
    if (task.includes('database') || task.includes('mongodb') || task.includes('postgresql')) return '🗄️';
    if (task.includes('file')) return '📁';
    if (task.includes('http') || task.includes('web')) return '🌐';
    if (task.includes('json') || task.includes('csv')) return '📋';
    if (task.includes('text') || task.includes('display') || task.includes('template') || task.includes('word') || task.includes('doc')) return '📝';
    if (task.includes('notification')) return '🔔';
    if (task.includes('loop') || task.includes('conditional') || task.includes('delay')) return '⚙️';
    if (task.includes('huggingface')) return '🤗';
    return '💬';
  };

  const getStatusIcon = () => {
    switch (data.status) {
      case 'running':
        return <Loader2 className="w-3 h-3 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle className="w-3 h-3 text-green-500" />;
      case 'error':
        return <AlertCircle className="w-3 h-3 text-red-500" />;
      default:
        return <Sparkles className="w-3 h-3 text-gray-400" />;
    }
  };

  return (
    <div
      className={`relative px-3 py-2 rounded-lg border-2 shadow-lg transition-all duration-200 min-w-[180px] ${selected
        ? theme === 'light'
          ? 'border-purple-500 bg-white shadow-purple-200'
          : 'border-purple-500 bg-gray-900 shadow-purple-900/50'
        : theme === 'light'
          ? 'border-gray-300 bg-white hover:border-gray-400'
          : 'border-white/20 bg-gray-900 hover:border-white/30'
        } ${data.status === 'running' ? 'ring-2 ring-blue-500 ring-opacity-50' : ''}`}
    >
      {/* Input Handle */}
      <Handle
        type="target"
        position={Position.Left}
        className={`!w-2 !h-2 !border-2 ${theme === 'light' ? '!bg-gray-300 !border-gray-400' : '!bg-gray-700 !border-gray-500'
          }`}
      />

      {/* Node Content */}
      <div className="flex items-start gap-2">
        {/* Icon */}
        <div className="flex-shrink-0 mt-0.5">
          <span className="text-base">{getTaskIcon(data.task)}</span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              {data.type === 'local' ? (
                <Cpu className="w-3 h-3 text-blue-500 flex-shrink-0" />
              ) : (
                <Cloud className="w-3 h-3 text-purple-500 flex-shrink-0" />
              )}
              <span
                className={`text-xs font-medium truncate ${theme === 'light' ? 'text-gray-900' : 'text-white'
                  }`}
                title={data.label}
              >
                {data.label.length > 20 ? data.label.substring(0, 20) + '...' : data.label}
              </span>
            </div>
            {getStatusIcon()}
          </div>

          {/* Task Type */}
          <div
            className={`text-[10px] px-1.5 py-0.5 rounded inline-block ${theme === 'light' ? 'bg-gray-100 text-gray-600' : 'bg-white/10 text-gray-400'
              }`}
          >
            {data.task}
          </div>

          {/* Provider (for API services) */}
          {data.provider && (
            <div
              className={`text-[9px] mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'
                }`}
            >
              {data.provider}
            </div>
          )}

          {/* Output Preview */}
          {data.output?.text && data.status === 'success' && (
            <div
              className={`text-[9px] mt-1.5 pt-1.5 border-t truncate ${theme === 'light' ? 'border-gray-200 text-gray-500' : 'border-white/10 text-gray-500'
                }`}
              title={data.output.text}
            >
              ✓ {data.output.text.substring(0, 40)}{data.output.text.length > 40 ? '...' : ''}
            </div>
          )}
        </div>
      </div>

      {/* Output Handles */}
      {(() => {
        const nodeDef = NODE_REGISTRY[data.task];

        // For elif, outputs can be dynamic (user adds/removes branches at runtime)
        // dynamicOutputs is set by the ConfigPanel via onUpdateNode
        const outputs = (data as any).dynamicOutputs || nodeDef?.outputs || [];

        // Only show multiple handles for branching nodes
        const isBranchingNode = data.task === 'logic.if-else' || data.task === 'logic.elif';

        if (!isBranchingNode || outputs.length <= 1) {
          return (
            <Handle
              type="source"
              position={Position.Right}
              className={`!w-2 !h-2 !border-2 ${theme === 'light' ? '!bg-gray-300 !border-gray-400' : '!bg-gray-700 !border-gray-500'
                }`}
            />
          );
        }

        return (
          <div className="absolute right-0 top-0 bottom-0 flex flex-col justify-around py-4 mr-[-4px]">
            {outputs.map((output: any) => (
              <div key={output.name} className="relative flex items-center justify-end">
                <span className="text-[8px] mr-2 opacity-50 uppercase tracking-tighter michroma">
                  {output.name}
                </span>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={output.name}
                  className={`!w-2 !h-2 !border-2 !static ${theme === 'light' ? '!bg-gray-300 !border-gray-400' : '!bg-gray-700 !border-gray-500'
                    }`}
                />
              </div>
            ))}
          </div>
        );
      })()}
    </div>
  );
};

export default memo(WorkflowNode);
