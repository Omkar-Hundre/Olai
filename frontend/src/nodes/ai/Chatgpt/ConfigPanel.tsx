/**
 * ChatGPT Node — Custom Config Panel
 *
 * Single unified panel (no tabs) with an ACTION SELECTOR at the top.
 * Fields show/hide dynamically based on the selected action.
 */

import { useState, useEffect, useRef } from 'react';
import { Paperclip, X as XIcon, Loader2, MessageSquare, Brain, Search, Globe } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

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

// ─── Action Definitions ─────────────────────────────────────────────────────

const ACTIONS = [
    {
        value: 'chat',
        label: 'Chat',
        icon: MessageSquare,
        description: 'Standard multimodal chat with file support',
        placeholder: 'Ask ChatGPT something...',
    },
    {
        value: 'chat_thinking',
        label: 'Reasoning',
        icon: Brain,
        description: 'Advanced reasoning and problem solving (o1 mode)',
        placeholder: 'What complex problem should ChatGPT solve?',
    },
    {
        value: 'chat_deep_research',
        label: 'Deep Research',
        icon: Search,
        description: 'In-depth research using broad information searches',
        placeholder: 'What topic should ChatGPT research?',
    },
    {
        value: 'chat_web_search',
        label: 'Web Search',
        icon: Globe,
        description: 'Search the live web for the latest info',
        placeholder: 'What should ChatGPT search for?',
    },
];

// ─── File Attachment Widget ─────────────────────────────────────────────────

const FileAttachment = ({
    files,
    onAdd,
    onRemove,
    theme,
}: {
    files: { name: string }[];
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

// ─── Main Panel ──────────────────────────────────────────────────────────────

const ChatGPTConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
    const action = nodeSettings.action || 'chat';
    const actionDef = ACTIONS.find(a => a.value === action) || ACTIONS[0];
    const showFiles = action === 'chat' || action === 'chat_thinking'; // ChatGPT supports files in reasoning mode too usually

    const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>(() => {
        return nodeSettings.attachedFiles || [];
    });

    useEffect(() => {
        if (!node) return;
        onSettingChange('attachedFiles', attachedFiles);
    }, [attachedFiles]);

    const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none resize-none ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
        : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
        }`;

    const labelCls = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;

    return (
        <div className="space-y-4">

            {/* ─── Action Selector ─────────────────────────────────────────── */}
            <div>
                <label className={labelCls}>Action</label>
                <div className="grid grid-cols-2 gap-1.5">
                    {ACTIONS.map((a) => {
                        const Icon = a.icon;
                        const isActive = action === a.value;
                        return (
                            <button
                                key={a.value}
                                type="button"
                                onClick={() => onSettingChange('action', a.value)}
                                className={`flex items-center gap-2 p-2 rounded-lg text-left text-[10px] font-medium transition-all border ${isActive
                                    ? theme === 'light'
                                        ? 'bg-purple-50 border-purple-400 text-purple-700'
                                        : 'bg-purple-500/15 border-purple-500/50 text-purple-300'
                                    : theme === 'light'
                                        ? 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                                        : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'
                                    }`}
                            >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{a.label}</span>
                            </button>
                        );
                    })}
                </div>
                <p className={`text-[10px] mt-1.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`}>
                    {actionDef.description}
                </p>
            </div>

            {/* ─── Prompt Input ────────────────────────────────────────────── */}
            <div>
                <label className={labelCls}>Prompt</label>
                <textarea
                    className={inputCls}
                    rows={4}
                    value={nodeSettings.prompt || ''}
                    onChange={(e) => onSettingChange('prompt', e.target.value)}
                    placeholder={actionDef.placeholder}
                />
            </div>

            {/* ─── File Attachment ────────────────────────────── */}
            {showFiles && (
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
            )}

            {/* ─── Output Display ──────────────────────────────────────────── */}
            <div className={`rounded-lg border p-3 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'}`}>
                <div className="flex items-center justify-between mb-2">
                    <label className={labelCls}>Output</label>
                    {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-500" />}
                </div>
                {isRunning ? (
                    <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                        {action === 'chat_deep_research' ? 'Researching...' : action === 'chat_thinking' ? 'Thinking deeply...' : 'Processing...'}
                    </p>
                ) : node.data.output ? (
                    <pre
                        className={`text-[11px] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'
                            }`}
                    >
                        {typeof node.data.output === 'string'
                            ? node.data.output
                            : node.data.output?.text || JSON.stringify(node.data.output?.data, null, 2) || ''}
                    </pre>
                ) : (
                    <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
                        <p className="text-xs">No output yet</p>
                        <p className="text-[10px] mt-1 opacity-75">Run the node to see results</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ChatGPTConfigPanel;
