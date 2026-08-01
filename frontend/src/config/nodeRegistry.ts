/**
 * Node Registry — Dynamic aggregator for all node plugins.
 * 
 * Automatically discovers all nodes in src/nodes/ using Vite's import.meta.glob.
 * To add a new node, simply create a folder in src/nodes/ with an index.ts.
 */

// ─── Types ──────────────────────────────────────────────────────────────────

export interface NodePort {
    name: string;
    type: 'text' | 'image' | 'audio' | 'video' | 'document' | 'json' | 'csv' | 'any';
    required?: boolean;
    description?: string;
}

export interface NodeSettingsField {
    key: string;
    label: string;
    type: 'text' | 'number' | 'select' | 'toggle' | 'slider' | 'textarea' | 'color' | 'json' | 'async-select';
    default?: any;
    options?: { label: string; value: any }[];
    min?: number;
    max?: number;
    step?: number;
    description?: string;
    placeholder?: string;
    group?: string;
    // ─── async-select specific ──────────────────────────────────────────
    optionsUrl?: string;
    optionsPayload?: object;
    optionsPath?: string;
}

export interface NodeDefinition {
    id: string;
    label: string;
    category: 'Input / Output' | 'AI' | 'Processing' | 'Database' | 'Tools';
    icon: string;
    description: string;
    inputs: NodePort[];
    outputs: NodePort[];
    settingsSchema: NodeSettingsField[];
    requiresInput: boolean;
    color?: string;
    actionFieldMap?: Record<string, string[]>;
    isTrigger?: boolean;
}

// ─── Dynamic Discovery ───────────────────────────────────────────────────────

// Import all node index files dynamically
const nodeModules = import.meta.glob('../nodes/**/index.ts', { eager: true });

export const NODE_REGISTRY: Record<string, NodeDefinition> = {};

// Aggregate metadata from all discovered modules
// Also registers any custom field types exported by nodes
Object.values(nodeModules).forEach((module: any) => {
    if (module.metadata) {
        const metadata = { ...module.metadata };
        if (module.actionFieldMap) {
            metadata.actionFieldMap = module.actionFieldMap;
        }
        NODE_REGISTRY[metadata.id] = metadata;
    }
    // If the node exports customFields, register them into the field registry
    if (module.customFields && typeof module.customFields === 'object') {
        // Lazy-import to avoid circular deps — the FieldRegistry will be ready by the time this runs
        import('../components/workflow/settings/FieldRegistry').then(({ registerFieldType }) => {
            for (const [type, component] of Object.entries(module.customFields)) {
                registerFieldType(type, component as any);
            }
        });
    }
});

// ─── Dynamic Node Registry (Runtime, No Restart) ─────────────────────────────

/** Holds node definitions fetched from /api/nodes/dynamic at runtime */
export const DYNAMIC_NODE_REGISTRY: Record<string, NodeDefinition> = {};

/** Listeners that get called when a new dynamic node is registered */
const _dynamicNodeListeners: Array<() => void> = [];

export function onDynamicNodesChange(fn: () => void) {
    _dynamicNodeListeners.push(fn);
    return () => {
        const idx = _dynamicNodeListeners.indexOf(fn);
        if (idx !== -1) _dynamicNodeListeners.splice(idx, 1);
    };
}

/**
 * Register a dynamically generated node definition at runtime.
 * Immediately visible in the sidebar and usable in the playground.
 */
export function registerDynamicNode(def: NodeDefinition) {
    DYNAMIC_NODE_REGISTRY[def.id] = def;
    NODE_REGISTRY[def.id] = def; // Also merge into the static registry for compatibility
    _dynamicNodeListeners.forEach(fn => fn());
}

/** Remove a dynamic node definition at runtime */
export function unregisterDynamicNode(id: string) {
    delete DYNAMIC_NODE_REGISTRY[id];
    delete NODE_REGISTRY[id];
    _dynamicNodeListeners.forEach(fn => fn());
}

// ─── Helper Functions ───────────────────────────────────────────────────────

/** Get all nodes grouped by category */
export function getNodesByCategory(): Record<string, NodeDefinition[]> {
    const grouped: Record<string, NodeDefinition[]> = {};
    for (const node of Object.values(NODE_REGISTRY)) {
        if (!grouped[node.category]) grouped[node.category] = [];
        grouped[node.category].push(node);
    }
    return grouped;
}

/** Get a node definition by task ID */
export function getNodeDefinition(taskId: string): NodeDefinition | undefined {
    return NODE_REGISTRY[taskId];
}

/** Get default settings for a node based on its schema */
export function getDefaultSettings(taskId: string): Record<string, any> {
    const node = NODE_REGISTRY[taskId];
    if (!node) return {};
    const defaults: Record<string, any> = {};
    for (const field of node.settingsSchema) {
        if (field.default !== undefined) {
            defaults[field.key] = field.default;
        }
    }
    return defaults;
}

/** Get the category order for sidebar display */
export function getCategoryOrder(): string[] {
    // Derived from the actual data to avoid hardcoding
    const categories = new Set(Object.values(NODE_REGISTRY).map(n => n.category));
    const order = ['Input / Output', 'AI', 'Processing', 'Database', 'Tools'];
    return order.filter(c => categories.has(c as any)).concat(
        Array.from(categories).filter(c => !order.includes(c))
    );
}
