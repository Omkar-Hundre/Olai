import { useState, useRef, useEffect } from 'react';
import { X, Sparkles, Loader2, CheckCircle2, AlertCircle, ChevronRight } from 'lucide-react';
import { api } from '@/lib/axios';
import { registerDynamicNode } from '@/config/nodeRegistry';
import { registerDynamicExecutor } from '@/config/nodeExecutors';

interface RequestNodeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onNodeCreated?: (node: any) => void;
}

type Status = 'idle' | 'generating' | 'success' | 'error';

const EXAMPLES = [
    'YouTube node that searches videos and gets metadata',
    'Spotify node to search tracks and get currently playing',
    'Hacker News node that fetches top stories',
    'Reddit node to get posts from a subreddit',
    'NSE India stock price fetcher',
    'OpenWeatherMap node for current weather',
];

export function RequestNodeModal({ isOpen, onClose, onNodeCreated }: RequestNodeModalProps) {
    const [request, setRequest] = useState('');
    const [status, setStatus] = useState<Status>('idle');
    const [result, setResult] = useState<any>(null);
    const [error, setError] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (isOpen && textareaRef.current) {
            textareaRef.current.focus();
        }
        if (!isOpen) {
            setStatus('idle');
            setError('');
            setResult(null);
        }
    }, [isOpen]);

    const handleGenerate = async () => {
        if (!request.trim()) return;
        setStatus('generating');
        setError('');
        setResult(null);

        try {
            const res = await api.post('/api/nodes/generate', { request: request.trim() });
            const { node } = res.data;

            // Register immediately — no refresh needed
            registerDynamicNode(node);
            registerDynamicExecutor(node.id);

            setResult(node);
            setStatus('success');
            onNodeCreated?.(node);
        } catch (err: any) {
            const msg = err.response?.data?.error || err.message || 'Unknown error';
            setError(msg);
            setStatus('error');
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative w-full max-w-lg mx-4 bg-[#0f0f1a] border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-gradient-to-r from-indigo-900/30 to-purple-900/30">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div>
                            <h2 className="text-white font-semibold text-sm">Request a New Node</h2>
                            <p className="text-white/40 text-xs">AI-generated, live in seconds</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {/* Input */}
                    <div>
                        <label className="text-xs font-medium text-white/60 mb-2 block">
                            Describe the service you want to connect
                        </label>
                        <textarea
                            ref={textareaRef}
                            value={request}
                            onChange={e => setRequest(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleGenerate();
                            }}
                            placeholder="e.g. YouTube node that searches videos and gets video metadata..."
                            rows={3}
                            disabled={status === 'generating'}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm placeholder:text-white/25 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all disabled:opacity-50"
                        />
                        <p className="text-white/25 text-xs mt-1">Tip: Press Ctrl+Enter to generate</p>
                    </div>

                    {/* Example chips */}
                    {status === 'idle' && (
                        <div className="space-y-1.5">
                            <p className="text-xs text-white/30 font-medium">Try one of these:</p>
                            <div className="flex flex-wrap gap-1.5">
                                {EXAMPLES.slice(0, 4).map(ex => (
                                    <button
                                        key={ex}
                                        onClick={() => setRequest(ex)}
                                        className="text-xs px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white/50 hover:text-white/80 hover:bg-indigo-500/10 hover:border-indigo-500/30 transition-all"
                                    >
                                        {ex.split(' ').slice(0, 3).join(' ')}...
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Status: Generating */}
                    {status === 'generating' && (
                        <div className="flex items-center gap-3 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                            <Loader2 className="w-5 h-5 text-indigo-400 animate-spin shrink-0" />
                            <div>
                                <p className="text-indigo-300 text-sm font-medium">Generating your node...</p>
                                <p className="text-indigo-400/60 text-xs">AI is designing the config and writing the handler</p>
                            </div>
                        </div>
                    )}

                    {/* Status: Success */}
                    {status === 'success' && result && (
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                            <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                                <p className="text-emerald-300 text-sm font-medium">
                                    {result.icon} {result.label} — ready!
                                </p>
                            </div>
                            <p className="text-emerald-400/70 text-xs pl-7">
                                {result.description}
                            </p>
                            <div className="pl-7 flex flex-wrap gap-1.5 pt-1">
                                {(result.settingsSchema || [])
                                    .filter((f: any) => f.key === 'action')
                                    .flatMap((f: any) => f.options || [])
                                    .map((opt: any) => (
                                        <span key={opt.value} className="text-xs px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                                            {opt.label}
                                        </span>
                                    ))}
                            </div>
                            <p className="text-emerald-500/50 text-xs pl-7">
                                Find it in the sidebar under <strong>Tools</strong>
                            </p>
                        </div>
                    )}

                    {/* Status: Error */}
                    {status === 'error' && (
                        <div className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                            <div>
                                <p className="text-red-300 text-sm font-medium">Generation failed</p>
                                <p className="text-red-400/70 text-xs mt-0.5">{error}</p>
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-3 pt-1">
                        {status === 'success' ? (
                            <>
                                <button
                                    onClick={onClose}
                                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-medium transition-all"
                                >
                                    Open in Sidebar
                                </button>
                                <button
                                    onClick={() => { setStatus('idle'); setRequest(''); }}
                                    className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 text-sm transition-all"
                                >
                                    Create Another
                                </button>
                            </>
                        ) : (
                            <>
                                <button
                                    onClick={handleGenerate}
                                    disabled={!request.trim() || status === 'generating'}
                                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all"
                                >
                                    {status === 'generating' ? (
                                        <><Loader2 className="w-4 h-4 animate-spin" /> Generating...</>
                                    ) : (
                                        <><Sparkles className="w-4 h-4" /> Generate Node <ChevronRight className="w-3 h-3" /></>
                                    )}
                                </button>
                                {status === 'error' && (
                                    <button
                                        onClick={handleGenerate}
                                        className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 text-sm transition-all"
                                    >
                                        Retry
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
