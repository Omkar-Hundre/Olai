import { WorkflowNodeData, MediaFile } from '@/components/workflow/WorkflowNode';

// ─── Types ──────────────────────────────────────────────────────────────────

export type NodeExecutionResult = {
    text?: string;
    format?: 'text' | 'json' | 'image' | 'audio' | 'video' | 'document' | 'csv' | 'other';
    files?: MediaFile[];
    data?: any;
    metadata?: any;
    // Loop support
    isLoop?: boolean;
    items?: any[];
    total?: number;
};

export type ExecutionHandler = (
    input: any,
    settings: any,
    nodeData: WorkflowNodeData,
    helpers: {
        updateNodeData: (nodeId: string, data: Partial<WorkflowNodeData>) => void;
        addActivity: (activity: any) => void;
        api: any;
        API_CONFIG: any;
    }
) => Promise<NodeExecutionResult>;

// ─── Dynamic Discovery ───────────────────────────────────────────────────────

// Import all node index files dynamically
const nodeModules = import.meta.glob('../nodes/**/index.ts', { eager: true });

export const NODE_EXECUTORS: Record<string, ExecutionHandler> = {};

// Aggregate executors from all discovered modules
Object.values(nodeModules).forEach((module: any) => {
    if (module.executor && module.metadata) {
        NODE_EXECUTORS[module.metadata.id] = module.executor;
    }
});

/**
 * Universal executor for dynamically generated nodes.
 * Routes directly to the backend task handler — no frontend logic needed.
 */
export const universalDynamicExecutor: ExecutionHandler = async (input, settings, nodeData, { api }) => {
    const response = await api.post('/api/tasks/execute', {
        type: nodeData.task,
        payload: {
            text: typeof input === 'string' ? input : input?.text || '',
            data: typeof input === 'object' ? input : {},
            files: input?.files || [],
            settings,
        },
    });

    const result = response.data;
    if (!result.success) throw new Error(result.error || 'Dynamic node execution failed');

    return {
        text: result.data?.text || JSON.stringify(result.data, null, 2),
        files: result.data?.files || [],
        data: result.data,
    };
};

/**
 * Register an executor for a dynamic node.
 * Uses the universal executor by default.
 */
export function registerDynamicExecutor(nodeId: string, executor?: ExecutionHandler) {
    NODE_EXECUTORS[nodeId] = executor || universalDynamicExecutor;
}
