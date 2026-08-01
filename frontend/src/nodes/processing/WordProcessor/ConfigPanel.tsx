/**
 * Word Processor - Config Panel
 * 
 * Single-tab design for both parsing and generation.
 * Compact and modern UI with action-specific fields.
 */

import { useState, ChangeEvent } from 'react';
import {
  FileText,
  Settings,
  Upload,
  Download,
  Plus,
  Trash2,
  FileSearch
} from 'lucide-react';
import { MediaFile } from '@/components/workflow/WorkflowNode';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  theme: string;
}

const WordConfigPanel = ({
  node,
  nodeSettings,
  onSettingChange,
  theme,
}: ConfigPanelProps) => {
  const [isUploading, setIsUploading] = useState(false);

  const action = nodeSettings.action || 'parse';
  const attachedFiles = nodeSettings.attachedFiles || [];
  const content = nodeSettings.content || '';
  const title = nodeSettings.title || '';

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const newFiles: MediaFile[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(f);
        });

        newFiles.push({
          name: f.name,
          type: 'document',
          size: f.size,
          base64: base64.split(',')[1],
          lastModified: f.lastModified
        });
      }
      onSettingChange('attachedFiles', [...attachedFiles, ...newFiles]);
    } catch (err) {
      console.error('File upload failed', err);
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = (index: number) => {
    const updated = [...attachedFiles];
    updated.splice(index, 1);
    onSettingChange('attachedFiles', updated);
  };

  const output = node.data.output;

  return (
    <div className="space-y-4">
      {/* Action Selection */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => onSettingChange('action', 'parse')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-all duration-200 border ${action === 'parse'
              ? 'bg-purple-500/10 border-purple-500/50 text-purple-400'
              : 'bg-transparent border-white/10 text-gray-400 hover:bg-white/5'
            }`}
        >
          <FileSearch className="w-4 h-4" />
          Read/Parse
        </button>
        <button
          onClick={() => onSettingChange('action', 'generate')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-all duration-200 border ${action === 'generate'
              ? 'bg-blue-500/10 border-blue-500/50 text-blue-400'
              : 'bg-transparent border-white/10 text-gray-400 hover:bg-white/5'
            }`}
        >
          <Plus className="w-4 h-4" />
          Generate
        </button>
      </div>

      <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-black/20 border-white/10'
        }`}>
        {action === 'parse' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60 flex items-center gap-2">
                <Upload className="w-3 h-3" />
                Input Document
              </label>
            </div>

            <div className="relative group">
              <input
                type="file"
                id="word-upload"
                accept=".docx"
                onChange={handleFileUpload}
                className="hidden"
              />
              <label
                htmlFor="word-upload"
                className={`w-full h-24 flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg cursor-pointer transition-all duration-200 ${theme === 'light'
                    ? 'border-gray-300 hover:border-purple-400 text-gray-500 hover:bg-gray-100'
                    : 'border-white/10 hover:border-purple-500/50 text-gray-400 hover:bg-purple-500/5'
                  }`}
              >
                <div className="p-2 rounded-full bg-purple-500/10 text-purple-400">
                  <FileText className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-medium">Click to upload .docx file</span>
              </label>
            </div>

            {attachedFiles.length > 0 && (
              <div className="space-y-2">
                {attachedFiles.map((file: MediaFile, idx: number) => (
                  <div key={idx} className={`flex items-center justify-between p-2 rounded-md ${theme === 'light' ? 'bg-white border border-gray-100' : 'bg-white/5 border border-white/5'
                    }`}>
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-3 h-3 text-purple-400 flex-shrink-0" />
                      <span className="text-[10px] font-medium truncate opacity-80">{file.name}</span>
                    </div>
                    <button onClick={() => removeFile(idx)} className="text-gray-500 hover:text-red-400 transition-colors">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60">
                Document Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => onSettingChange('title', e.target.value)}
                placeholder="Pricing_Sheet_V2"
                className={`w-full px-3 py-1.5 rounded-md border text-sm focus:outline-none transition-colors ${theme === 'light'
                    ? 'bg-white border-gray-200 focus:border-blue-400'
                    : 'bg-black/40 border-white/10 focus:border-blue-500/50'
                  }`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider font-semibold opacity-60">
                Document Content
              </label>
              <textarea
                value={content}
                onChange={(e) => onSettingChange('content', e.target.value)}
                rows={6}
                placeholder="# Main Title\n\n- Bullet point 1\n- Bullet point 2\n\nNormal paragraph text here..."
                className={`w-full px-3 py-2 rounded-md border text-sm font-mono resize-none focus:outline-none transition-colors ${theme === 'light'
                    ? 'bg-white border-gray-200 focus:border-blue-400'
                    : 'bg-black/40 border-white/10 focus:border-blue-500/50 text-blue-100'
                  }`}
              />
              <p className="text-[9px] opacity-40 italic">
                Use # for headings and - or * for bullet points.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Output Console */}
      {output && (
        <div className={`p-4 rounded-xl border ${theme === 'light' ? 'bg-green-50/50 border-green-200' : 'bg-green-500/5 border-green-500/20'
          }`}>
          <div className="flex items-center justify-between mb-3">
            <label className="text-[10px] uppercase tracking-wider font-semibold text-green-500/80 flex items-center gap-2">
              <Settings className="w-3 h-3 text-green-500" />
              Runtime Result
            </label>
            {action === 'generate' && output.files?.[0] && (
              <a
                href={`data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${output.files[0].base64}`}
                download={output.files[0].name}
                className="flex items-center gap-1 text-[10px] font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded hover:bg-green-500/20 transition-all"
              >
                <Download className="w-3 h-3" />
                Download docx
              </a>
            )}
          </div>

          <div className={`text-[11px] leading-relaxed font-mono ${theme === 'light' ? 'text-green-800' : 'text-green-300'
            }`}>
            {action === 'parse' && output.text ? (
              <div className="whitespace-pre-wrap max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                {output.text}
              </div>
            ) : (
              <pre className="whitespace-pre-wrap">
                {typeof output === 'string'
                  ? output
                  : (output.text || JSON.stringify(output.data || output, null, 2))}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WordConfigPanel;
