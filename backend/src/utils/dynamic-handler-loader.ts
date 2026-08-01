import { taskDispatcher, TaskHandler } from '../tasks/index';
import { logger } from './logger';

/**
 * Dynamic Handler Loader
 *
 * Hot-loads a CommonJS `.handler.js` file into the running TaskDispatcher
 * without requiring a server restart (bypasses the tsx watch compilation).
 *
 * Works by:
 * 1. Clearing Node.js require() cache for the target file
 * 2. require()-ing the module to get the handler class
 * 3. Instantiating it and registering to the live taskDispatcher
 */
export function loadDynamicHandler(handlerPath: string): { success: boolean; type?: string; error?: string } {
    try {
        // Clear the cached module so we always get a fresh load
        const resolvedPath = require.resolve(handlerPath);
        if (require.cache[resolvedPath]) {
            delete require.cache[resolvedPath];
        }

        const mod = require(resolvedPath);

        let registered: string | null = null;

        // Support both direct class export and named exports
        const candidates = [
            mod,
            mod.default,
            ...Object.values(mod),
        ].filter(Boolean);

        for (const candidate of candidates) {
            if (typeof candidate !== 'function') continue;

            // Check if it looks like a TaskHandler subclass
            const proto = candidate.prototype;
            const isHandler = proto && typeof proto.handle === 'function' && 'type' in proto;

            if (isHandler) {
                const instance = new candidate();
                if (instance.type) {
                    taskDispatcher.register(instance);
                    registered = instance.type;
                    logger.info(`[DynamicLoader] Hot-registered handler: ${instance.type} from ${handlerPath}`);
                    break;
                }
            }
        }

        if (!registered) {
            return { success: false, error: 'No valid TaskHandler class found in module.' };
        }

        return { success: true, type: registered };
    } catch (err: any) {
        logger.error(`[DynamicLoader] Failed to load handler from ${handlerPath}:`, err.message);
        return { success: false, error: err.message };
    }
}

/**
 * Load all handler.js files from a given directory (for initial startup scan).
 */
export function loadAllDynamicHandlers(dir: string): number {
    const fs = require('fs');
    const path = require('path');
    let loaded = 0;

    if (!fs.existsSync(dir)) return 0;

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.handler.js')) {
            const result = loadDynamicHandler(path.join(dir, entry.name));
            if (result.success) loaded++;
        }
    }
    return loaded;
}
