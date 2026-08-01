import { useMemo } from 'react';
import { 
  Play, CheckCircle2, Loader2, AlertCircle, 
  Type, Upload, Cpu, Zap, Radio, MessageSquare, Mail, Calendar,
  ChevronRight, Sparkles
} from 'lucide-react';
import { Node } from 'reactflow';
import { WorkflowNodeData } from './ProjectStudio';

interface DynamicWorkflowUIProps {
  nodes: Node<WorkflowNodeData>[];
  isRunning: boolean;
  onRun: () => void;
  onUpdateNode: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
  theme: 'light' | 'dark';
}

export const DynamicWorkflowUI = ({ 
  nodes, 
  isRunning, 
  onRun, 
  onUpdateNode,
  theme 
}: DynamicWorkflowUIProps) => {
  // Identify key nodes for the UI
  const inputNodes = useMemo(() => 
    nodes.filter(n => n.data.task?.startsWith('io.') || n.data.task === 'file-upload' || n.data.task?.includes('trigger')),
  [nodes]);

  const processNodes = useMemo(() => 
    nodes.filter(n => !inputNodes.find(inNode => inNode.id === n.id)), 
  [nodes, inputNodes]);

  const getIcon = (task: string) => {
    if (task?.includes('text')) return <Type size={16} />;
    if (task?.includes('file')) return <Upload size={16} />;
    if (task?.includes('whatsapp')) return <MessageSquare size={16} />;
    if (task?.includes('gmail') || task?.includes('email')) return <Mail size={16} />;
    if (task?.includes('calendar')) return <Calendar size={16} />;
    if (task?.includes('ai') || task?.includes('chatgpt') || task?.includes('gemini') || task?.includes('claude')) return <Cpu size={16} />;
    return <Zap size={16} />;
  };

  return (
    <div className={`flex flex-col h-full transition-colors duration-500 ${
      theme === 'light' ? 'bg-white' : 'bg-[#050608]'
    }`}>
      {/* Header */}
      <div className={`p-5 border-b transition-colors ${
        theme === 'light' ? 'border-gray-100 bg-gray-50/50' : 'border-white/5 bg-gradient-to-b from-white/[0.02] to-transparent'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center border transition-all ${
              theme === 'light' ? 'bg-indigo-50 border-indigo-100' : 'bg-indigo-500/10 border-indigo-500/20'
            }`}>
              <Sparkles size={18} className={theme === 'light' ? 'text-indigo-600' : 'text-indigo-400'} />
            </div>
            <div>
              <h3 className={`text-[11px] font-bold michroma tracking-tight ${theme === 'light' ? 'text-gray-900' : 'text-white/90'}`}>Automation Interface</h3>
              <p className={`text-[9px] michroma uppercase tracking-widest mt-0.5 ${theme === 'light' ? 'text-gray-400' : 'text-white/30'}`}>Project View</p>
            </div>
          </div>
        </div>

        <button
          onClick={onRun}
          disabled={isRunning}
          className={`w-full flex items-center justify-center gap-3 py-4 rounded-[1.25rem] font-bold michroma text-[11px] transition-all relative overflow-hidden group ${
            isRunning 
              ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5' 
              : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-xl shadow-indigo-600/20 border border-indigo-500/30'
          }`}
        >
          {isRunning ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Processing Workflow...</span>
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              <Play size={16} className="fill-current" />
              <span>Launch Automation</span>
              <ChevronRight size={14} className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </>
          )}
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
        
        {/* INPUT SECTION */}
        {inputNodes.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Radio size={12} className={theme === 'light' ? 'text-indigo-500' : 'text-indigo-400'} />
              <span className={`text-[9px] michroma font-bold uppercase tracking-widest ${theme === 'light' ? 'text-gray-400' : 'text-white/40'}`}>Configuration & Inputs</span>
            </div>
            
            <div className="space-y-3">
              {inputNodes.map(node => (
                <div key={node.id} className={`p-4 rounded-xl border transition-all group ${
                  theme === 'light' ? 'bg-white border-gray-100 shadow-sm hover:border-indigo-200' : 'bg-white/[0.02] border-white/5 hover:bg-white/[0.04]'
                }`}>
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-transform group-hover:scale-110 ${
                      theme === 'light' ? 'bg-indigo-50 text-indigo-600' : 'bg-indigo-500/10 text-indigo-400'
                    }`}>
                      {getIcon(node.data.task)}
                    </div>
                    <span className={`text-[11px] font-bold ${theme === 'light' ? 'text-gray-800' : 'text-white/80'}`}>{node.data.label}</span>
                  </div>

                  {node.data.task?.includes('text') && (
                    <textarea
                      placeholder="Enter details here..."
                      value={node.data.settings?.text || ''}
                      onChange={(e) => onUpdateNode(node.id, { settings: { ...node.data.settings, text: e.target.value } })}
                      className={`w-full border rounded-lg p-2.5 text-[11px] outline-none min-h-[80px] resize-none transition-all ${
                        theme === 'light' ? 'bg-gray-50 border-gray-200 text-gray-700 focus:border-indigo-500/50' : 'bg-black/40 border-white/10 text-white/80 focus:border-indigo-500/50'
                      }`}
                    />
                  )}

                  {(node.data.task === 'file-upload' || node.data.task?.includes('file')) && (
                    <div className={`border-2 border-dashed rounded-lg p-4 flex flex-col items-center justify-center gap-1.5 transition-all ${
                      theme === 'light' ? 'border-gray-200 bg-gray-50 hover:border-indigo-300' : 'border-white/5 bg-black/20 hover:border-indigo-500/30'
                    }`}>
                      <Upload size={18} className={theme === 'light' ? 'text-gray-400' : 'text-white/20'} />
                      <span className={`text-[9px] ${theme === 'light' ? 'text-gray-500' : 'text-white/40'}`}>Drag or upload files</span>
                    </div>
                  )}

                  {node.data.task?.includes('trigger') && (
                    <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border ${
                      theme === 'light' ? 'bg-indigo-50 border-indigo-100' : 'bg-indigo-500/5 border-indigo-500/10'
                    }`}>
                      <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse" />
                      <span className={`text-[9px] font-medium ${theme === 'light' ? 'text-indigo-600' : 'text-indigo-300/80'}`}>Monitoring active</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROGRESS SECTION */}
        {processNodes.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Zap size={12} className={theme === 'light' ? 'text-emerald-600' : 'text-emerald-400'} />
              <span className={`text-[9px] michroma font-bold uppercase tracking-widest ${theme === 'light' ? 'text-gray-400' : 'text-white/40'}`}>Workflow Progress</span>
            </div>

            <div className={`relative pl-4 space-y-3 border-l ml-2 transition-colors ${theme === 'light' ? 'border-gray-100' : 'border-white/5'}`}>
              {processNodes.map((node, idx) => (
                <div key={node.id} className="relative">
                  {/* Step Connector Label */}
                  <div className={`absolute left-[-21px] top-2 w-3.5 h-3.5 rounded-full border flex items-center justify-center z-10 transition-colors ${
                    theme === 'light' ? 'bg-white border-gray-200' : 'bg-[#050608] border-white/10'
                  }`}>
                    {node.data.status === 'success' ? (
                      <CheckCircle2 size={10} className="text-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                    ) : node.data.status === 'running' ? (
                      <Loader2 size={10} className="text-indigo-400 animate-spin" />
                    ) : node.data.status === 'error' ? (
                      <AlertCircle size={10} className="text-red-500" />
                    ) : (
                      <div className={`w-1 h-1 rounded-full ${theme === 'light' ? 'bg-gray-300' : 'bg-white/20'}`} />
                    )}
                  </div>

                  <div className={`p-3.5 rounded-xl border transition-all ${
                    node.data.status === 'running' 
                      ? 'bg-indigo-500/5 border-indigo-500/30 shadow-lg shadow-indigo-500/5 scale-[1.01]' 
                      : theme === 'light' ? 'bg-gray-50/30 border-gray-100 opacity-80' : 'bg-white/[0.01] border-white/5 opacity-60'
                  }`}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] font-bold ${theme === 'light' ? 'text-gray-800' : 'text-white/80'}`}>{node.data.label}</span>
                      <span className={`text-[8px] michroma uppercase ${theme === 'light' ? 'text-gray-300' : 'text-white/20'}`}>Step {idx + 1}</span>
                    </div>
                    
                    {node.data.status === 'success' && node.data.output?.text && (
                      <p className={`text-[9px] italic line-clamp-2 mt-1 leading-relaxed ${theme === 'light' ? 'text-gray-500' : 'text-white/40'}`}>
                        "{node.data.output.text}"
                      </p>
                    )}

                    {node.data.status === 'error' && (
                      <p className="text-[8px] text-red-400 mt-1 flex items-center gap-1 font-medium">
                        <AlertCircle size={9} />
                        {node.data.error || 'Failed'}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className={`p-5 border-t opacity-30 text-center transition-colors ${theme === 'light' ? 'border-gray-100' : 'border-white/5'}`}>
        <p className={`text-[8px] michroma uppercase tracking-[0.2em] ${theme === 'light' ? 'text-gray-500' : 'text-white/50'}`}>Workflow Engine v1.2</p>
      </div>
    </div>
  );
};
