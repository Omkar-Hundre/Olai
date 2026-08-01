/**
 * Delay Node — Custom Config Panel
 * 
 * Unified single-pane UI for setting delay duration with units.
 * Supports File Attachments to be forwarded.
 */

import { useState, useEffect, useRef } from 'react';
import { Clock, Loader2, Info, Paperclip, X as XIcon } from 'lucide-react';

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
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] rounded-lg border transition-colors ${theme === 'light'
                            ? 'border-gray-300 text-gray-600 hover:bg-gray-50'
                            : 'border-white/10 text-gray-400 hover:bg-white/5'
                        }`}
                >
                    <Paperclip className="w-3.5 h-3.5" />
                    Attach Files
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    multiple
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
                            className={`flex items-center justify-between px-2 py-1 rounded text-[11px] ${theme === 'light' ? 'bg-gray-100 text-gray-700' : 'bg-white/5 text-gray-300'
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

const DelayConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
    const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>(() => {
        return nodeSettings.attachedFiles || [];
    });

    useEffect(() => {
        onSettingChange('attachedFiles', attachedFiles);
    }, [attachedFiles]);

    const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${theme === 'light'
            ? 'bg-white border-gray-300 text-gray-900 focus:border-blue-500'
            : 'bg-white/5 border-white/10 text-white focus:border-blue-500'
        }`;

    const labelCls = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'
        }`;

    const units = [
        { label: 'Milliseconds (ms)', value: 'ms' },
        { label: 'Seconds (s)', value: 's' },
        { label: 'Minutes (min)', value: 'min' },
        { label: 'Hours (hr)', value: 'hour' },
        { label: 'Days (d)', value: 'day' }
    ];

    return (
        <div className="space-y-4">
            {/* ─── Delay Settings ─────────────────────────────────────────── */}
            <div className="flex gap-2">
                <div className="flex-1">
                    <label className={labelCls}>Delay Value</label>
                    <input
                        type="number"
                        className={inputCls}
                        value={nodeSettings.delayValue ?? 2}
                        onChange={(e) => onSettingChange('delayValue', parseFloat(e.target.value))}
                        min={0}
                        step={0.1}
                    />
                </div>
                <div className="w-1/2">
                    <label className={labelCls}>Unit</label>
                    <select
                        className={inputCls}
                        value={nodeSettings.delayUnit || 's'}
                        onChange={(e) => onSettingChange('delayUnit', e.target.value)}
                    >
                        {units.map((u) => (
                            <option key={u.value} value={u.value}>
                                {u.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* ─── File Attachment ─────────────────────────────────────────── */}
            <div>
                <label className={labelCls}>Forwarded Files (Optional Additions)</label>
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
                            setAttachedFiles((prev) => [...prev, ...newFiles]);
                        } catch (error: any) {
                            console.error('Failed to upload files', error);
                            alert(`File upload failed: ${error.message}`);
                        }
                    }}
                    onRemove={(i) => setAttachedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    theme={theme}
                />
            </div>

            <div className={`flex items-start gap-2 p-2 rounded text-[10px] ${theme === 'light' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                }`}>
                <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <p>This node pauses the workflow. All data received on the input port (including text and files) will be merged with any files uploaded here and forwarded after the delay.</p>
            </div>

            {/* ─── Execution Status / Output ────────────────────────────────── */}
            <div className={`rounded-lg border p-3 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'
                }`}>
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                        <Clock className={`w-3.5 h-3.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`} />
                        <label className={labelCls}>Status / Forwarded Data</label>
                    </div>
                    {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />}
                </div>

                {isRunning ? (
                    <div className="flex items-center gap-2">
                        <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                            Waiting for {nodeSettings.delayValue ?? 2} {nodeSettings.delayUnit || 's'}...
                        </p>
                    </div>
                ) : node.data.output ? (
                    <div>
                        <p className={`text-[10px] mb-2 font-medium ${theme === 'light' ? 'text-green-600' : 'text-green-400'}`}>
                            ✅ Execution completed. Forwarded:
                        </p>
                        <pre className={`text-[11px] whitespace-pre-wrap break-words max-h-[150px] overflow-y-auto ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'
                            }`}>
                            {typeof node.data.output === 'string'
                                ? node.data.output
                                : JSON.stringify(node.data.output, null, 2)}
                        </pre>
                    </div>
                ) : (
                    <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
                        <p className="text-xs">No data forwarded yet</p>
                        <p className="text-[10px] mt-1 opacity-75">Connect an input and run the workflow</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DelayConfigPanel;
