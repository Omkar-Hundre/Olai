import { useEffect, useCallback } from 'react';
import axios from 'axios';
import { registerDynamicNode } from '@/config/nodeRegistry';
import { registerDynamicExecutor } from '@/config/nodeExecutors';

const API_BASE = '/api';

/**
 * useDynamicNodes
 *
 * Fetches all dynamically generated nodes from the backend on mount
 * and registers them into the live NODE_REGISTRY + NODE_EXECUTORS.
 *
 * Call this once at the App or Playground root — nodes become available
 * immediately throughout the app without any page refresh.
 */
export function useDynamicNodes() {
    const fetchAndRegister = useCallback(async () => {
        try {
            const res = await axios.get(`${API_BASE}/nodes/dynamic`);
            const nodes: any[] = res.data?.nodes || [];
            nodes.forEach((def: any) => {
                registerDynamicNode(def);
                registerDynamicExecutor(def.id);
            });
            console.log(`[DynamicNodes] Registered ${nodes.length} dynamic node(s)`);
        } catch (e) {
            // Silence if backend not ready yet
        }
    }, []);

    useEffect(() => {
        fetchAndRegister();
    }, [fetchAndRegister]);

    return { refresh: fetchAndRegister };
}
