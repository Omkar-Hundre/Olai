import React, { useState, useCallback } from 'react';
import { Search, Settings, Sparkles } from 'lucide-react';
import { getNodesByCategory, getCategoryOrder } from '@/config/nodeRegistry';
import { RequestNodeModal } from './RequestNodeModal';
import { useDynamicNodes } from '@/hooks/useDynamicNodes';

interface NodePaletteProps {
    theme: string;
}

export const NodePalette: React.FC<NodePaletteProps> = ({ theme }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
    // Force re-render when dynamic nodes are added
    const [, forceUpdate] = useState(0);

    // Load persisted dynamic nodes on mount
    const { refresh } = useDynamicNodes();

    const handleNodeCreated = useCallback(() => {
        // Trigger a re-render so the new node shows up in the list
        forceUpdate(n => n + 1);
    }, []);

    const nodesByCategory = getNodesByCategory();
    const categoryOrder = getCategoryOrder();

    const handleDragStart = (e: React.DragEvent, taskId: string) => {
        e.dataTransfer.setData('application/reactflow', 'workflowNode');
        e.dataTransfer.setData('application/task', taskId);
        e.dataTransfer.effectAllowed = 'move';
    };

    return (
        <>
            <div className={`w-60 flex flex-col border-r h-full overflow-hidden ${theme === 'dark' ? 'border-white/10 bg-[#0a0b0d]' : 'border-gray-200 bg-white shadow-sm'
                }`}>
                {/* Search Header */}
                <div className="p-3 border-b border-inherit">
                    <h2 className="text-sm font-bold mb-3 flex items-center gap-1.5 uppercase tracking-wider opacity-80">
                        <Settings className="w-3.5 h-3.5 text-purple-500" />
                        Nodes
                    </h2>
                    <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                        <input
                            type="text"
                            placeholder="Search..."
                            className={`w-full pl-8 pr-3 py-1.5 rounded-md text-xs border focus:outline-none focus:ring-1 focus:ring-purple-500/50 transition-all ${theme === 'dark'
                                    ? 'bg-white/5 border-white/10 text-white placeholder:text-gray-600'
                                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
                                }`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    {/* Request Node Button */}
                    <button
                        onClick={() => setIsRequestModalOpen(true)}
                        className="mt-2.5 w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed border-indigo-500/40 text-xs text-indigo-400 hover:bg-indigo-500/10 hover:border-indigo-500/70 hover:text-indigo-300 transition-all group"
                    >
                        <Sparkles className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                        Request a Node
                    </button>
                </div>

                {/* Node List */}
                <div className="flex-1 overflow-y-auto p-2 scrollbar-hide space-y-4">
                    {categoryOrder.map((category) => {
                        const categoryNodes = nodesByCategory[category] || [];
                        const filteredNodes = categoryNodes.filter(n =>
                            n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            n.description.toLowerCase().includes(searchQuery.toLowerCase())
                        );

                        if (filteredNodes.length === 0) return null;

                        return (
                            <div key={category} className="space-y-1.5">
                                <h3 className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1 px-1">
                                    {category}
                                </h3>
                                <div className="grid grid-cols-1 gap-1.5">
                                    {filteredNodes.map((node) => (
                                        <div
                                            key={node.id}
                                            draggable
                                            onDragStart={(e) => handleDragStart(e, node.id)}
                                            className={`group p-2 rounded-lg border transition-all cursor-grab active:cursor-grabbing hover:shadow-sm ${
                                                (node as any)._isDynamic
                                                    ? theme === 'dark'
                                                        ? 'bg-indigo-500/5 border-indigo-500/20 hover:border-indigo-500/50 hover:bg-indigo-500/10'
                                                        : 'bg-indigo-50 border-indigo-200 hover:border-indigo-400'
                                                    : theme === 'dark'
                                                        ? 'bg-white/5 border-white/10 hover:border-purple-500/50 hover:bg-purple-500/5'
                                                        : 'bg-white border-gray-100 hover:border-purple-500/50 hover:bg-purple-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <span className="text-sm flex-shrink-0">{node.icon}</span>
                                                <span className="text-xs font-semibold truncate">{node.label}</span>
                                                {(node as any)._isDynamic && (
                                                    <span className="ml-auto text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 font-medium shrink-0">
                                                        AI
                                                    </span>
                                                )}
                                            </div>
                                            {node.description && (
                                                <p className="text-[10px] text-gray-500 leading-tight line-clamp-1 group-hover:line-clamp-none transition-all">
                                                    {node.description}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <RequestNodeModal
                isOpen={isRequestModalOpen}
                onClose={() => setIsRequestModalOpen(false)}
                onNodeCreated={handleNodeCreated}
            />
        </>
    );
};
