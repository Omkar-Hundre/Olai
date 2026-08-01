/**
 * If/Else Node — Config Panel
 *
 * A unified view for defining branch conditions and seeing live results.
 * No tabs — just the condition and the I/O preview.
 */

import { useState, useRef, useEffect } from 'react';
import { Copy, Check, FileText, Zap, HelpCircle } from 'lucide-react';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  onUpdateNode: (nodeId: string, updates: any) => void;
  theme: string;
  isRunning?: boolean;
}

const IfElseConfigPanel = ({
  node,
  nodeSettings,
  onSettingChange,
  theme,
}: ConfigPanelProps) => {
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const condition = nodeSettings.condition || '';
  const outputData = node.data.output;
  const isTrue = outputData?.selectedOutput === 'true';
  const hasOutput = !!outputData?.selectedOutput;

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.max(80, textareaRef.current.scrollHeight) + 'px';
    }
  }, [condition]);

  const handleCopy = () => {
    if (outputData) {
      navigator.clipboard.writeText(JSON.stringify(outputData, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Description & Help */}
      <div className={`p-3 rounded-lg border ${
        theme === 'light' ? 'bg-indigo-50/50 border-indigo-100 text-indigo-800' : 'bg-indigo-500/5 border-indigo-500/20 text-indigo-300'
      }`}>
        <div className="flex items-center gap-2 mb-1">
          <HelpCircle className="w-3.5 h-3.5" />
          <span className="text-[11px] font-bold">Branching Logic</span>
        </div>
        <p className="text-[10px] opacity-80 leading-relaxed">
          The workflow will continue down the <strong>TRUE</strong> path if the condition is met, otherwise it follows the <strong>FALSE</strong> path.
        </p>
      </div>

      {/* Condition Editor */}
      <div>
        <label className={`text-[10px] font-semibold uppercase tracking-[0.1em] block mb-2 ${
          theme === 'light' ? 'text-gray-500' : 'text-gray-400'
        }`}>
          Condition (JavaScript)
        </label>
        <div className="relative group">
           <textarea
            ref={textareaRef}
            value={condition}
            onChange={(e) => onSettingChange('condition', e.target.value)}
            spellCheck={false}
            className={`w-full rounded-xl border p-3 text-[12px] leading-relaxed resize-none transition-all ${
              theme === 'light'
                ? 'bg-gray-50 border-gray-200 text-gray-900 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50'
                : 'bg-black/40 border-white/10 text-gray-100 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500/50'
            } focus:outline-none`}
            style={{ fontFamily: "'Fira Code', 'Consolas', 'Monaco', monospace", minHeight: '80px', tabSize: 2 }}
            placeholder="e.g. input.text.includes('Alert')"
          />
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Zap className={`w-3 h-3 ${theme === 'light' ? 'text-purple-400' : 'text-purple-500'}`} />
          </div>
        </div>
        <div className="mt-2 space-y-1">
          <p className={`text-[9px] ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
            Variables: <code>input.text</code>, <code>input.data</code>, <code>input.files</code>
          </p>
          <p className={`text-[9px] ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
            Examples: <code>input.data.price &gt; 100</code> or <code>input.files.length &gt; 0</code>
          </p>
        </div>
      </div>

      {/* Input Preview (Collapsible/Compact) */}
      {node.data.input && (
        <div className={`p-3 rounded-xl border ${
          theme === 'light' ? 'bg-gray-50/50 border-gray-100' : 'bg-white/[0.02] border-white/5'
        }`}>
          <div className="flex items-center gap-2 mb-2">
            <FileText className={`w-3 h-3 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${
              theme === 'light' ? 'text-gray-500' : 'text-gray-400'
            }`}>Input Context</span>
          </div>
          <pre className={`text-[10px] max-h-32 overflow-auto custom-scrollbar font-mono ${
            theme === 'light' ? 'text-gray-600' : 'text-gray-400'
          }`}>
            {JSON.stringify(node.data.input, null, 2)}
          </pre>
        </div>
      )}

      {/* Output / Branching Result */}
      {hasOutput && (
        <div className={`p-4 rounded-xl border transition-all ${
          isTrue 
            ? (theme === 'light' ? 'bg-emerald-50 border-emerald-100' : 'bg-emerald-500/5 border-emerald-500/20')
            : (theme === 'light' ? 'bg-amber-50 border-amber-100' : 'bg-amber-500/5 border-amber-500/20')
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full animate-pulse ${isTrue ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className={`text-[11px] font-bold michroma uppercase tracking-widest ${
                isTrue 
                  ? (theme === 'light' ? 'text-emerald-700' : 'text-emerald-400')
                  : (theme === 'light' ? 'text-amber-700' : 'text-amber-400')
              }`}>
                Branch: {outputData.selectedOutput}
              </span>
            </div>
            <button
               onClick={handleCopy}
               className={`p-1 rounded hover:bg-black/5 transition-colors ${
                 theme === 'light' ? 'text-gray-400' : 'text-gray-600'
               }`}
             >
               {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
             </button>
          </div>
          <p className={`text-[10px] leading-relaxed opacity-80 ${
             theme === 'light' ? 'text-gray-700' : 'text-gray-300'
          }`}>
            {isTrue 
              ? "The condition was met. Executing the TRUE branch." 
              : "The condition was not met. Executing the FALSE branch."}
          </p>
        </div>
      )}
    </div>
  );
};

export default IfElseConfigPanel;
