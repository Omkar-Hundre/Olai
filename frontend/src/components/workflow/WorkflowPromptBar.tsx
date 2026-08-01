import React, { useState, useRef } from 'react';
import { Mic, Paperclip, Send, Loader2, X } from 'lucide-react';
import { api } from '@/lib/axios';
import { NODE_REGISTRY, registerDynamicNode } from '@/config/nodeRegistry';

interface WorkflowPromptBarProps {
  onWorkflowGenerated: (workflow: any, newNodes?: any[]) => void;
  theme?: 'light' | 'dark';
}

export const WorkflowPromptBar: React.FC<WorkflowPromptBarProps> = ({ onWorkflowGenerated, theme = 'dark' }) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() && files.length === 0) return;

    setLoading(true);

    try {
      const existingNodes = Object.values(NODE_REGISTRY);
      
      const response = await api.post('/api/workflow/autonomous-generate', {
        prompt,
        existingNodes
      });

      if (response.data?.success) {
        const { workflow, newNodes = [] } = response.data;

        // 1. Register any autonomously created nodes
        newNodes.forEach((node: any) => {
          registerDynamicNode(node);
        });

        // 2. Apply the workflow
        if (workflow) {
          onWorkflowGenerated(workflow, newNodes);
          setPrompt('');
          setFiles([]);
        }
      }
    } catch (error) {
      console.error('Error generating autonomous workflow:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const isDark = theme === 'dark';

  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-50">
      {/* File Previews */}
      {files.length > 0 && (
        <div className={`mb-3 flex flex-wrap gap-2 p-2 rounded-2xl border ${isDark ? 'bg-[#0f1115]/90 border-white/10' : 'bg-white/90 border-gray-200'} backdrop-blur-md`}>
          {files.map((file, i) => (
            <div key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium ${isDark ? 'bg-white/5 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>
              <span className="truncate max-w-[120px]">{file.name}</span>
              <button onClick={() => removeFile(i)} className="hover:text-red-500 transition-colors">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <form 
        onSubmit={handleSubmit}
        className={`relative flex items-center p-2 rounded-[32px] border shadow-2xl transition-all ${
          isDark 
            ? 'bg-[#0f1115]/90 border-white/10 focus-within:border-purple-500/50' 
            : 'bg-white/90 border-gray-200 focus-within:border-purple-500/50'
        } backdrop-blur-xl group`}
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`p-3 rounded-full transition-all ${isDark ? 'text-gray-400 hover:bg-white/5 hover:text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'}`}
        >
          <Paperclip size={20} />
        </button>
        
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          multiple 
          className="hidden" 
        />

        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the workflow you want to build..."
          className={`flex-1 bg-transparent border-none focus:ring-0 px-4 py-2 text-sm placeholder:text-gray-500 ${isDark ? 'text-white' : 'text-gray-900'}`}
        />

        <div className="flex items-center gap-1 pr-1">
          <button
            type="button"
            className={`p-3 rounded-full transition-all ${isDark ? 'text-gray-400 hover:bg-white/5 hover:text-white' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'}`}
          >
            <Mic size={20} />
          </button>

          <button
            type="submit"
            disabled={loading || (!prompt.trim() && files.length === 0)}
            className={`p-3 rounded-full shadow-lg transition-all ${
              loading 
                ? 'bg-gray-700 cursor-not-allowed text-gray-400' 
                : 'bg-purple-600 hover:bg-purple-700 text-white hover:scale-105 active:scale-95'
            }`}
          >
            {loading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
          </button>
        </div>
      </form>
    </div>
  );
};
