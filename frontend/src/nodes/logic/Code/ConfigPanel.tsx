/**
 * Code Node — Config Panel
 *
 * A compact monospace code editor with a live output preview.
 * No tabs, no complexity — just code input and output display.
 */

import { useState, useEffect, useRef } from 'react';
import { Copy, Check, FileText } from 'lucide-react';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  onUpdateNode: (nodeId: string, updates: any) => void;
  theme: string;
  isRunning?: boolean;
}

const TEMPLATES: { label: string; code: string }[] = [
  {
    label: 'Pass Through',
    code: `// Pass all data through unchanged
return {
  text: input.text || '',
  data: input.data || {},
  files: input.files || [],
};`,
  },
  {
    label: 'Build WhatsApp Config',
    code: `// Build config for WhatsApp node with Receive Config enabled
const row = input.data || {};

// Helper: Ensure phone has country code (e.g., prepend 91 if it's 10 digits)
let phone = String(row.phone || row.number || row.Phone || row.Number || '').trim();
if (phone.length === 10) phone = '91' + phone; 

return {
  text: \`Sending to \${phone}\`,
  data: {
    action: 'send_message',
    contact: phone,
    messageText: row.message || row.Message || row.text || 'Hello!',
  },
};`,
  },
  {
    label: 'Extract Field',
    code: `// Extract a single field from input data
const data = input.data || {};
const value = data.name || data.Name || '';
return {
  text: value,
  data: { extracted: value },
};`,
  },
  {
    label: 'JSON Transformer',
    code: `// Transform JSON structure
const data = input.data || {};
const transformed = {
  ...data,
  processedAt: new Date().toISOString(),
};
return {
  text: JSON.stringify(transformed, null, 2),
  data: transformed,
};`,
  },
];

const CodeConfigPanel = ({
  node,
  nodeSettings,
  onSettingChange,
  theme,
}: ConfigPanelProps) => {
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const code = nodeSettings.code || '';
  const outputData = node.data.output;
  const outputText = typeof outputData === 'string'
    ? outputData
    : outputData?.text || (outputData?.data ? JSON.stringify(outputData.data, null, 2) : '');

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.max(200, textareaRef.current.scrollHeight) + 'px';
    }
  }, [code]);

  const handleCopy = () => {
    if (outputText) {
      navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-3">
      {/* Templates */}
      <div>
        <label className={`text-[10px] font-semibold uppercase tracking-wider block mb-1.5 ${
          theme === 'light' ? 'text-gray-600' : 'text-gray-400'
        }`}>
          Templates
        </label>
        <div className="flex flex-wrap gap-1">
          {TEMPLATES.map((t, i) => (
            <button
              key={i}
              onClick={() => onSettingChange('code', t.code)}
              className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                theme === 'light'
                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  : 'bg-white/5 text-gray-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Code Editor */}
      <div>
        <label className={`text-[10px] font-semibold uppercase tracking-wider block mb-1.5 ${
          theme === 'light' ? 'text-gray-600' : 'text-gray-400'
        }`}>
          JavaScript Code
        </label>
        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => onSettingChange('code', e.target.value)}
          spellCheck={false}
          className={`w-full rounded-md border p-3 text-[12px] leading-relaxed resize-none ${
            theme === 'light'
              ? 'bg-gray-50 border-gray-200 text-gray-900 focus:ring-1 focus:ring-purple-300'
              : 'bg-black/40 border-white/10 text-gray-100 focus:ring-1 focus:ring-purple-500/50'
          } focus:outline-none`}
          style={{ fontFamily: "'Fira Code', 'Consolas', 'Monaco', monospace", minHeight: '200px', tabSize: 2 }}
          placeholder="Write your JavaScript code here..."
        />
        <p className={`text-[9px] mt-1 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
          <code>input</code> has <code>.text</code>, <code>.data</code>, <code>.files</code>. Return <code>{'{'}text, data{'}'}</code>.
        </p>
      </div>

      {/* Input Preview */}
      {node.data.input && (
        <div>
          <label className={`text-[10px] font-semibold uppercase tracking-wider block mb-1.5 ${
            theme === 'light' ? 'text-gray-600' : 'text-gray-400'
          }`}>
            <FileText className="w-3 h-3 inline mr-1" />
            Input Preview
          </label>
          <pre className={`rounded-md border p-2 text-[10px] max-h-24 overflow-auto ${
            theme === 'light'
              ? 'bg-gray-50 border-gray-200 text-gray-800'
              : 'bg-black/30 border-white/5 text-gray-400'
          }`} style={{ fontFamily: 'monospace' }}>
            {typeof node.data.input === 'string'
              ? node.data.input
              : JSON.stringify(node.data.input, null, 2)}
          </pre>
        </div>
      )}

      {/* Output Console */}
      {outputText && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className={`text-[10px] font-semibold uppercase tracking-wider ${
              theme === 'light' ? 'text-gray-600' : 'text-gray-400'
            }`}>
              Output
            </label>
            <button
              onClick={handleCopy}
              className={`p-1 rounded transition-colors ${
                theme === 'light' ? 'hover:bg-gray-100 text-gray-400' : 'hover:bg-white/5 text-gray-500'
              }`}
            >
              {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
          <pre className={`rounded-md border p-2 text-[10px] max-h-40 overflow-auto ${
            theme === 'light'
              ? 'bg-green-50 border-green-100 text-green-900'
              : 'bg-green-900/10 border-green-500/20 text-green-300'
          }`} style={{ fontFamily: 'monospace' }}>
            {outputText}
          </pre>
        </div>
      )}

      {/* Error Display */}
      {node.data.error && (
        <div className={`rounded-md border p-2 text-[10px] ${
          theme === 'light'
            ? 'bg-red-50 border-red-100 text-red-800'
            : 'bg-red-900/10 border-red-500/20 text-red-300'
        }`}>
          ❌ {node.data.error}
        </div>
      )}
    </div>
  );
};

export default CodeConfigPanel;
