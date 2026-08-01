/**
 * CSV Parser Node — Custom Config Panel
 * 
 * Unified single-pane UI for data extraction and filtering from CSV/Excel.
 */

import { useState, useEffect, useRef } from 'react';
import { Paperclip, X as XIcon, Loader2, Table, Filter, List } from 'lucide-react';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  theme: string;
  isRunning?: boolean;
}

interface AttachedFile {
  name: string;
  type: string;
  size: number;
  filePath?: string;
  url?: string;
}

// ─── File Attachment Widget ──────────────────────────────────────────────────

const FileAttachment = ({
  files,
  onAdd,
  onRemove,
  theme,
}: {
  files: AttachedFile[];
  onAdd: (f: File[]) => void;
  onRemove: (i: number) => void;
  theme: string;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] rounded-lg border transition-colors ${
            theme === 'light'
              ? 'border-gray-300 text-gray-600 hover:bg-gray-50'
              : 'border-white/10 text-gray-400 hover:bg-white/5'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" />
          Select CSV/Excel File
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) onAdd(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
      </div>
      {files.length > 0 && (
        <div className="mt-2 space-y-1">
          {files.map((f, i) => (
            <div
              key={i}
              className={`flex items-center justify-between px-2 py-1 rounded text-[11px] ${
                theme === 'light' ? 'bg-gray-100 text-gray-700' : 'bg-white/5 text-gray-300'
              }`}
            >
              <span className="truncate max-w-[200px]">{f.name}</span>
              <button onClick={() => onRemove(i)} className="ml-2 opacity-60 hover:opacity-100">
                <XIcon className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const CsvParserConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>(() => {
    return nodeSettings.attachedFiles || [];
  });

  useEffect(() => {
    onSettingChange('attachedFiles', attachedFiles);
  }, [attachedFiles]);

  const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${
    theme === 'light'
      ? 'bg-white border-gray-300 text-gray-900 focus:border-green-500'
      : 'bg-white/5 border-white/10 text-white focus:border-green-500'
  }`;

  const labelCls = `text-[11px] font-medium mb-1 block ${
    theme === 'light' ? 'text-gray-700' : 'text-gray-300'
  }`;

  return (
    <div className="space-y-4">
      {/* ─── File Selection ─────────────────────────────────────────── */}
      <div>
        <label className={labelCls}>Source File</label>
        <FileAttachment
          files={attachedFiles}
          onAdd={async (files) => {
            try {
              const newFiles: AttachedFile[] = [];
              for (const f of files) {
                const formData = new FormData();
                formData.append('file', f);
                const token = localStorage.getItem('olai_token');
                const res = await fetch(`http://localhost:9000/api/upload`, {
                  method: 'POST',
                  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                  body: formData,
                });
                if (!res.ok) throw new Error('Backend upload failed');
                const result = await res.json();
                newFiles.push({
                  name: f.name,
                  type: f.type,
                  size: f.size,
                  filePath: result.data.filePath,
                  url: result.data.url,
                });
              }
              // Only allow one file at a time for parsing logic convenience (merging is also possible but one is clearer)
              setAttachedFiles(newFiles);
            } catch (error: any) {
              console.error('Failed to upload files', error);
              alert(`File upload failed: ${error.message}`);
            }
          }}
          onRemove={() => setAttachedFiles([])}
          theme={theme}
        />
      </div>

      {/* ─── Header Filtering ────────────────────────────────────────── */}
      <div>
        <div className="flex items-center gap-1.5 mb-1">
          <List className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
          <label className={labelCls}>Required Headers</label>
        </div>
        <input
          type="text"
          className={inputCls}
          placeholder="e.g. Name, Email, Phone (comma separated)"
          value={nodeSettings.selectedHeaders || ''}
          onChange={(e) => onSettingChange('selectedHeaders', e.target.value)}
        />
        <p className="text-[10px] opacity-60 mt-1">Leave empty to extract all columns.</p>
      </div>

      {/* ─── Row Filtering ───────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <Filter className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
            <label className={labelCls}>Row Filter (Value)</label>
          </div>
          <input
            type="text"
            className={inputCls}
            placeholder="Search text..."
            value={nodeSettings.rowFilter || ''}
            onChange={(e) => onSettingChange('rowFilter', e.target.value)}
          />
        </div>
        <div>
          <div className="flex items-center gap-1.5 mb-1">
            <Table className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
            <label className={labelCls}>In Column (Optional)</label>
          </div>
          <input
            type="text"
            className={inputCls}
            placeholder="Column name"
            value={nodeSettings.filterColumn || ''}
            onChange={(e) => onSettingChange('filterColumn', e.target.value)}
          />
        </div>
      </div>

      {/* ─── Output Display ──────────────────────────────────────────── */}
      <div className={`rounded-lg border p-3 ${
        theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <label className={labelCls}>Extracted Data</label>
          {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-green-500" />}
        </div>
        
        {isRunning ? (
          <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
            Parsing file...
          </p>
        ) : node.data.output ? (
          <div>
            <div className="flex items-center justify-between mb-2">
               <span className="text-[10px] text-green-600 font-medium">✅ {Array.isArray(node.data.output) ? node.data.output.length : 0} rows extracted</span>
            </div>
            <pre className={`text-[11px] whitespace-pre-wrap break-words max-h-[150px] overflow-y-auto ${
              theme === 'light' ? 'text-gray-800' : 'text-gray-200'
            }`}>
              {JSON.stringify(node.data.output, null, 2)}
            </pre>
          </div>
        ) : (
          <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
            <p className="text-xs">No data extracted yet</p>
            <p className="text-[10px] mt-1 opacity-75">Configure filters and run the node</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CsvParserConfigPanel;
