/**
 * WhatsApp Messenger — Custom Config Panel
 *
 * Single unified view (no tabs). The action dropdown changes the visible fields
 * in real-time. Advanced settings are in a collapsible section.
 * This component is rendered INSTEAD of the generic tab layout.
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Paperclip, X as XIcon, Loader2, Info, Zap } from 'lucide-react';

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
    name: string;
    type: string;
    size: number;
    filePath?: string;
    url?: string;
}

// ─── Action definitions matching API.txt exactly ─────────────────────────────

interface ActionDef {
    label: string;
    value: string;
    fields: string[];     // which input fields to show
    description: string;
}

const ACTIONS: ActionDef[] = [
    { value: 'send_message', label: '📤 Send Message', fields: ['contact', 'messageText'], description: 'Send a text message to a contact' },
    { value: 'send_file', label: '📁 Send File', fields: ['contact', 'messageText', 'file'], description: 'Send a file with optional caption' },
    { value: 'send_audio', label: '🎙️ Send Audio', fields: ['contact', 'audioDuration'], description: 'Record and send an audio message' },
    { value: 'get_chats', label: '💬 Get Chats', fields: [], description: 'Retrieve all chat conversations' },
    { value: 'get_messages', label: '📩 Get Messages', fields: ['contact', 'messageLimit'], description: 'Get messages from a specific contact' },
    { value: 'search_contact', label: '🔍 Search Contact', fields: ['contact'], description: 'Search for a contact by name' },
    { value: 'mark_read', label: '✅ Mark Read', fields: ['contact'], description: 'Mark messages as read for a contact' },
    { value: 'reply_message', label: '↩️ Reply Message', fields: ['contact', 'messageText'], description: 'Reply to the latest message from a contact' },
    { value: 'get_unread', label: '🔔 Get Unread', fields: [], description: 'Get all unread messages' },
    { value: 'get_contacts', label: '📋 Get Contacts', fields: [], description: 'List all saved contacts from CSV' },
    { value: 'sync_contacts', label: '🔄 Sync Contacts', fields: [], description: 'Scrape contacts from WhatsApp UI to CSV' },
];

// ─── Contact Picker (Multi-Select) ────────────────────────────────────────────

interface Contact {
    name: string;
    unreadCount?: number;
}

const ContactPicker = ({
    value,
    onChange,
    theme,
}: {
    value: string | string[];
    onChange: (v: string[]) => void;
    theme: string;
}) => {
    const [contacts, setContacts] = useState<Contact[]>([]);
    const [filtered, setFiltered] = useState<Contact[]>([]);
    const [search, setSearch] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    // Normalize value to array
    const selectedValues: string[] = useMemo(() => {
        return Array.isArray(value) ? value : (typeof value === 'string' && value.trim() ? value.split(',').map(v => v.trim()) : []);
    }, [value]);

    const fetchContacts = async (sync = false) => {
        const action = sync ? 'sync_contacts' : 'get_contacts';
        if (sync) setIsSyncing(true);
        else setLoading(true);

        try {
            const response = await fetch('http://localhost:6547/v1/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ automation: 'whatsapp', action }),
            });
            if (response.status === 429) {
                console.warn('[ContactPicker] WhatsApp busy, skipping contact fetch.');
                return; // Silently skip if resource is busy
            }
            const j = await response.json();

            // sync_contacts returns { contacts: [...] }, get_contacts returns { contacts: ["Name1", ...] }
            let list: Contact[] = [];
            if (sync && j?.data?.contacts) {
                list = j.data.contacts;
            } else if (j?.data?.contacts) {
                list = j.data.contacts.map((c: any) => typeof c === 'string' ? { name: c } : c);
            }

            setContacts(list);
            setFiltered(list);
        } catch (err) {
            console.error("Failed to fetch contacts", err);
        } finally {
            setLoading(false);
            setIsSyncing(false);
        }
    };

    // Don't auto-fetch on mount — contacts are fetched lazily when dropdown opens
    // This prevents 429 contention with active WhatsApp workflows

    useEffect(() => {
        const q = search.toLowerCase();
        setFiltered(contacts.filter((c) =>
            !selectedValues.includes(c.name) &&
            c.name.toLowerCase().includes(q)
        ));
    }, [search, contacts, selectedValues]);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const toggleContact = (contact: string) => {
        if (selectedValues.includes(contact)) {
            onChange(selectedValues.filter(c => c !== contact));
        } else {
            onChange([...selectedValues, contact]);
            setSearch('');
        }
    };

    const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${theme === 'light'
        ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
        : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
        }`;

    useEffect(() => {
        if (isOpen && !isSyncing && !loading) {
            fetchContacts();
        }
    }, [isOpen]);

    return (
        <div ref={ref} className="relative">
            <div className="flex items-center justify-between mb-1">
                <label className={`text-[11px] font-medium block ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                    Contacts
                </label>
                <button
                    onClick={() => fetchContacts(true)}
                    disabled={isSyncing}
                    className={`text-[10px] flex items-center gap-1 hover:underline disabled:opacity-50 ${theme === 'light' ? 'text-purple-600' : 'text-purple-400'}`}
                >
                    {isSyncing ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : null}
                    {isSyncing ? 'Syncing...' : 'Sync Contacts'}
                </button>
            </div>

            {/* Selected Tags */}
            {selectedValues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                    {selectedValues.map((c) => (
                        <div
                            key={c}
                            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] ${theme === 'light' ? 'bg-purple-100 text-purple-700 border-purple-200' : 'bg-purple-500/20 text-purple-200 border-purple-500/30'} border`}
                        >
                            <span className="truncate max-w-[120px]">{c}</span>
                            <button
                                onClick={() => toggleContact(c)}
                                className={`p-0.5 rounded-full hover:bg-black/10 transition-colors`}
                            >
                                <XIcon className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <input
                className={inputCls}
                value={search}
                onChange={(e) => {
                    setSearch(e.target.value);
                    setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                placeholder={loading ? 'Loading contacts...' : (selectedValues.length > 0 ? 'Search to add more...' : 'Search contacts...')}
            />
            {isOpen && filtered.length > 0 && (
                <div
                    className={`absolute z-50 w-full mt-1 max-h-[180px] overflow-y-auto rounded-lg border shadow-xl ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-[#1a1d23] border-white/10'
                        }`}
                >
                    {filtered.slice(0, 50).map((c, i) => (
                        <div
                            key={`${c.name}-${i}`}
                            className={`px-3 py-1.5 text-xs cursor-pointer transition-colors flex items-center justify-between ${theme === 'light' ? 'hover:bg-purple-50 text-gray-800' : 'hover:bg-white/10 text-gray-200'}`}
                            onClick={() => {
                                toggleContact(c.name);
                            }}
                        >
                            <span className="truncate">{c.name}</span>
                            {c.unreadCount ? (
                                <span className="flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-green-500 text-white text-[9px] font-bold">
                                    {c.unreadCount}
                                </span>
                            ) : null}
                        </div>
                    ))}
                    {filtered.length > 50 && (
                        <div className="px-3 py-1 text-[10px] opacity-50">
                            {filtered.length - 50} more — type to narrow results
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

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

const WhatsAppConfigPanel = ({ node, nodeSettings, onSettingChange, theme, isRunning }: ConfigPanelProps) => {
    const [advancedOpen, setAdvancedOpen] = useState(false);
    const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>(() => {
        return nodeSettings.attachedFiles || [];
    });

    const currentAction = nodeSettings.action || 'send_message';
    const actionDef = ACTIONS.find((a) => a.value === currentAction) || ACTIONS[0];
    const visibleFields = actionDef.fields;

    // Sync files to node settings and data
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
            {/* ─── Action Selector ─────────────────────────────────────────── */}
            <div className={`p-4 border rounded-xl ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-white/5 border-white/10'}`}>
                <div className="flex items-center gap-2 mb-3">
                    <label className={labelCls}>Messenger Action</label>
                </div>
                <select
                    value={currentAction}
                    onChange={(e) => onSettingChange('action', e.target.value)}
                    className={`w-full px-3 py-2 text-xs rounded-lg border outline-none ${theme === 'light'
                        ? 'bg-white border-gray-300 text-gray-900'
                        : 'bg-black/40 border-white/10 text-white'
                        }`}
                >
                    {ACTIONS.map((a) => (
                        <option key={a.value} value={a.value}>
                            {a.label}
                        </option>
                    ))}
                </select>
                <div className="mt-2 flex items-start gap-2 p-2 rounded-lg bg-black/5 border border-white/5">
                    <Info className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
                    <p className={`text-[10px] leading-relaxed ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                        {actionDef.description}
                    </p>
                </div>
            </div>

            {/* ─── Main Configuration Section ─────────────────────────────── */}
            <div className="space-y-4">
                {/* Contact Picker (if needed) */}
                {visibleFields.includes('contact') && (
                    <div>
                        <ContactPicker
                            value={nodeSettings.contact || ''}
                            onChange={(v) => onSettingChange('contact', v)}
                            theme={theme}
                        />
                    </div>
                )}

                {/* Message Input (if needed) */}
                {visibleFields.includes('messageText') && (
                    <div>
                        <label className={labelCls}>
                            {currentAction === 'send_file' ? 'Caption (optional)' : 'Message Content'}
                        </label>
                        <textarea
                            className={`${inputCls} min-h-[100px]`}
                            rows={4}
                            value={nodeSettings.messageText || ''}
                            onChange={(e) => onSettingChange('messageText', e.target.value)}
                            placeholder="Type your message here..."
                        />
                    </div>
                )}

                {/* File Attachment */}
                {(visibleFields.includes('file') || visibleFields.includes('messageText')) && (
                    <div>
                        <label className={labelCls}>Attachments</label>
                        <div className={`p-3 border-2 border-dashed rounded-lg ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-black/20 border-white/10'}`}>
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
                    </div>
                )}
            </div>

            {/* ─── No-config actions info ──────────────────────────────────── */}
            {visibleFields.length === 0 && (
                <div className={`p-6 rounded-xl border border-dashed text-center ${theme === 'light' ? 'bg-gray-50 text-gray-500 border-gray-200' : 'bg-white/5 text-gray-400 border-white/10'}`}>
                    <Zap className="w-5 h-5 text-gray-400 mx-auto mb-2" />
                    <p className="text-xs font-bold">Direct Action</p>
                    <p className="text-[10px] opacity-60">This action executes without parameters.</p>
                </div>
            )}

            {/* ─── Advanced Settings ───────────────────────────────────────── */}
            {(visibleFields.includes('audioDuration') || visibleFields.includes('messageLimit')) && (
                <div className={`border rounded-lg overflow-hidden ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-white/5 border-white/10'}`}>
                    <button
                        onClick={() => setAdvancedOpen(!advancedOpen)}
                        className={`w-full flex items-center justify-between px-4 py-2 text-[10px] font-bold uppercase transition-all ${theme === 'light' ? 'text-gray-600 hover:bg-gray-100' : 'text-gray-400 hover:bg-white/5'
                            }`}
                    >
                        Advanced
                        <ChevronDown
                            className={`w-3 h-3 transition-transform duration-300 ${advancedOpen ? 'rotate-180' : ''}`}
                        />
                    </button>
                    {advancedOpen && (
                        <div className="px-4 pb-4 space-y-3">
                            {visibleFields.includes('messageLimit') && (
                                <div>
                                    <label className={labelCls}>Limit</label>
                                    <input
                                        type="number"
                                        className={inputCls}
                                        value={nodeSettings.messageLimit || 20}
                                        onChange={(e) => onSettingChange('messageLimit', parseInt(e.target.value) || 20)}
                                        min={1}
                                        max={100}
                                    />
                                </div>
                            )}
                            {visibleFields.includes('audioDuration') && (
                                <div>
                                    <label className={labelCls}>Voice Duration (ms)</label>
                                    <input
                                        type="number"
                                        className={inputCls}
                                        value={nodeSettings.audioDuration || 3000}
                                        onChange={(e) => onSettingChange('audioDuration', parseInt(e.target.value) || 3000)}
                                        min={1000}
                                        max={60000}
                                        step={1000}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ─── Output Console ──────────────────────────────────────────── */}
            <div className={`p-4 border rounded-xl ${theme === 'light' ? 'bg-white border-gray-200' : 'bg-black/20 border-white/10'}`}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <label className={labelCls}>Output Console</label>
                        {isRunning && <Loader2 className="w-3 h-3 animate-spin text-purple-500" />}
                    </div>
                </div>

                {isRunning ? (
                    <div className={`rounded-lg p-3 text-[10px] font-mono ${theme === 'light' ? 'bg-gray-50 text-gray-800' : 'bg-black/40 text-gray-300'}`}>
                        <p className="opacity-60">Executing...</p>
                    </div>
                ) : node.data.output ? (
                    <div className="space-y-3">
                        {/* ── Rich File Previews ─────────────────────────── */}
                        {(() => {
                            const output = node.data.output;
                            const files: any[] = output?.files || output?.data?.files || [];

                            if (files.length > 0) {
                                return (
                                    <div className="space-y-2">
                                        {files.map((file: any, idx: number) => {
                                            const mimeType = file.type || '';
                                            const isAudio = mimeType.startsWith('audio') || /\.(ogg|mp3|wav|m4a|opus)$/i.test(file.name || '');
                                            const isImage = mimeType.startsWith('image') || /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name || '');
                                            const isVideo = mimeType.startsWith('video') || /\.(mp4|webm|mov)$/i.test(file.name || '');

                                            // Build a usable src URL
                                            const src = file.base64
                                                ? `data:${mimeType || 'application/octet-stream'};base64,${file.base64}`
                                                : file.url || '';

                                            return (
                                                <div key={idx} className={`rounded-lg border p-2 ${theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-black/30 border-white/10'}`}>
                                                    {/* File header */}
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className={`text-[10px] font-medium truncate max-w-[200px] ${theme === 'light' ? 'text-gray-700' : 'text-gray-300'}`}>
                                                            {isAudio ? '🎵' : isImage ? '🖼️' : isVideo ? '🎬' : '📄'} {file.name || `File ${idx + 1}`}
                                                        </span>
                                                        {src && (
                                                            <a
                                                                href={src}
                                                                download={file.name || `file_${idx}`}
                                                                className={`text-[9px] font-bold px-2 py-0.5 rounded transition-colors ${theme === 'light' ? 'bg-gray-200 text-gray-600 hover:bg-gray-300' : 'bg-white/10 text-gray-400 hover:bg-white/15'}`}
                                                            >
                                                                ⬇ Download
                                                            </a>
                                                        )}
                                                    </div>

                                                    {/* Audio player */}
                                                    {isAudio && src && (
                                                        <audio controls preload="metadata" className="w-full h-8 mt-1" style={{ minWidth: 0 }}>
                                                            <source src={src} type={mimeType || 'audio/ogg'} />
                                                            Your browser does not support audio playback.
                                                        </audio>
                                                    )}

                                                    {/* Image preview */}
                                                    {isImage && src && (
                                                        <img
                                                            src={src}
                                                            alt={file.name || 'Image'}
                                                            className="w-full max-h-[200px] object-contain rounded mt-1"
                                                        />
                                                    )}

                                                    {/* Video player */}
                                                    {isVideo && src && (
                                                        <video controls preload="metadata" className="w-full max-h-[200px] rounded mt-1">
                                                            <source src={src} type={mimeType || 'video/mp4'} />
                                                        </video>
                                                    )}

                                                    {/* Size info */}
                                                    {file.size > 0 && (
                                                        <p className={`text-[9px] mt-1 opacity-50 ${theme === 'light' ? 'text-gray-500' : 'text-gray-500'}`}>
                                                            {file.size < 1024 ? `${file.size} B` : file.size < 1048576 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / 1048576).toFixed(1)} MB`}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                );
                            }
                            return null;
                        })()}

                        {/* ── Text Output ────────────────────────────────── */}
                        {(() => {
                            const output = node.data.output;
                            const files: any[] = output?.files || output?.data?.files || [];
                            // If there are files, don't dump the full JSON of data—show a summary instead
                            const rawText = typeof output === 'string'
                                ? output
                                : output?.text || '';

                            if (rawText) {
                                return (
                                    <div className={`rounded-lg p-3 text-[10px] font-mono whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${
                                        theme === 'light' ? 'bg-gray-50 text-gray-800 border border-gray-200' : 'bg-black/40 text-gray-300 border border-white/5'
                                    }`}>
                                        {rawText}
                                    </div>
                                );
                            }

                            // No files and no text — show data as JSON
                            if (files.length === 0 && output?.data) {
                                return (
                                    <div className={`rounded-lg p-3 text-[10px] font-mono whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${
                                        theme === 'light' ? 'bg-gray-50 text-gray-800 border border-gray-200' : 'bg-black/40 text-gray-300 border border-white/5'
                                    }`}>
                                        {JSON.stringify(output.data, null, 2)}
                                    </div>
                                );
                            }

                            return null;
                        })()}
                    </div>
                ) : (
                    <div className={`rounded-lg p-3 text-[10px] font-mono ${theme === 'light' ? 'bg-gray-50 text-gray-800' : 'bg-black/40 text-gray-300'}`}>
                        <p className="opacity-30 italic">No data received</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default WhatsAppConfigPanel;
