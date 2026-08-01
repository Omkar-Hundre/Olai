/**
 * Image Generation Node — Custom Config Panel
 *
 * Single unified view (no tabs) with Model Selector, Prompt, and File Attachment.
 */

import { useState, useEffect, useRef } from 'react';
import { Paperclip, X as XIcon, Loader2, Image as ImageIcon } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ConfigPanelProps {
    node: { id: string; data: any };
    nodeSettings: Record<string, any>;
    onSettingChange: (key: string, value: any) => void;
    onUpdateNode: (nodeId: string, updates: any) => void;
    theme: string;
    isRunning?: boolean;
}

interface AttachedFile {
    id?: string;
    name: string;
    type: string;
    size: number;
    filePath?: string;
    url?: string;
}

const MODELS = [
    { value: 'chatgpt', label: '🤖 ChatGPT', description: 'OpenAI image generation (DALL·E)' },
    { value: 'gemini', label: '✨ Gemini', description: 'Google Gemini image generation' },
];

// ─── File Attachment Widget ──────────────────────────────────────────────────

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
                    Attach Reference Image
                </button>
                <input
                    ref={inputRef}
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx,.txt"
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

const ImageGenerationConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
    const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>(() => {
        return nodeSettings.attachedFiles || [];
    });

    const currentModel = nodeSettings.model || 'chatgpt';
    const modelDef = MODELS.find(m => m.value === currentModel) || MODELS[0];

    useEffect(() => {
        if (!node) return;
        onSettingChange('attachedFiles', attachedFiles);
    }, [attachedFiles]);

    const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none resize-none ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
        : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
        }`;

    const labelCls = `text-[11px] font-medium mb-1 block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`;

    // Check if output contains images
    const outputData = node.data.output?.data || node.data.output || {};
    const outputImages = outputData.images || [];
    const outputText = outputData.text || (typeof node.data.output === 'string' ? node.data.output : node.data.output?.text);

    return (
        <div className="space-y-4">

            {/* ─── Model Selector ─────────────────────────────────────────── */}
            <div>
                <label className={labelCls}>Model</label>
                <select
                    value={currentModel}
                    onChange={(e) => onSettingChange('model', e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${theme === 'light'
                        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
                        : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
                        }`}
                >
                    {MODELS.map((m) => (
                        <option key={m.value} value={m.value}>
                            {m.label}
                        </option>
                    ))}
                </select>
                <p className={`text-[10px] mt-1 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                    {modelDef.description}
                </p>
            </div>

            {/* ─── Prompt Input ───────────────────────────────────────────── */}
            <div>
                <label className={labelCls}>Prompt</label>
                <textarea
                    className={inputCls}
                    rows={4}
                    value={nodeSettings.prompt || ''}
                    onChange={(e) => onSettingChange('prompt', e.target.value)}
                    placeholder="Describe the image you want to generate..."
                />
            </div>

            {/* ─── File Attachment ─────────────────────────────────────────── */}
            <FileAttachment
                files={attachedFiles}
                onAdd={async (files) => {
                    try {
                        const newFiles: AttachedFile[] = [];
                        for (const f of files) {
                            const formData = new FormData();
                            formData.append('file', f);
                            const token = localStorage.getItem('olai_token');
                            const res = await fetch('http://localhost:9000/api/upload', {
                                method: 'POST',
                                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                                body: formData,
                            });
                            if (!res.ok) throw new Error('Backend upload failed');
                            const result = await res.json();
                            newFiles.push({
                                id: result.data.id,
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
                onRemove={async (i) => {
                    const fileToRemove = attachedFiles[i];
                    if (fileToRemove?.filePath) {
                        try {
                            const token = localStorage.getItem('olai_token');
                            const id = fileToRemove.id;
                            if (id) {
                                await fetch(`http://localhost:9000/api/uploaded/${id}`, {
                                    method: 'DELETE',
                                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                                });
                            }
                        } catch (err) {
                            console.error('Failed to delete file from backend', err);
                        }
                    }
                    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== i));
                }}
                theme={theme}
            />

            {/* ─── Output Display ──────────────────────────────────────────── */}
            <div className={`rounded-lg border p-3 ${theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'}`}>
                <div className="flex items-center justify-between mb-2">
                    <label className={labelCls}>Output</label>
                    {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-500" />}
                </div>
                {isRunning ? (
                    <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                        Generating image...
                    </p>
                ) : outputImages.length > 0 ? (
                    <div className="space-y-2">
                        {outputImages.map((img: any, i: number) => (
                            <div key={i} className="rounded-lg overflow-hidden border border-white/10">
                                <img
                                    src={img.url || img}
                                    alt={`Generated image ${i + 1}`}
                                    className="w-full h-auto max-h-[300px] object-contain"
                                />
                            </div>
                        ))}
                        {outputText && (
                            <pre className={`text-[11px] whitespace-pre-wrap break-words mt-2 ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'}`}>
                                {outputText}
                            </pre>
                        )}
                    </div>
                ) : node.data.output ? (
                    <pre
                        className={`text-[11px] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${theme === 'light' ? 'text-gray-800' : 'text-gray-200'}`}
                    >
                        {typeof node.data.output === 'string'
                            ? node.data.output
                            : node.data.output?.text || JSON.stringify(node.data.output?.data, null, 2) || ''}
                    </pre>
                ) : (
                    <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
                        <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p className="text-xs">No output yet</p>
                        <p className="text-[10px] mt-1 opacity-75">Run the node to generate images</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ImageGenerationConfigPanel;
