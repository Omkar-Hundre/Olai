import { taskDispatcher, TaskHandler } from './index';
import { logger } from '../utils/logger';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

/**
 * Dynamically discovers and registers all TaskHandlers inside the src/tasks directory
 */
export async function initializeTaskSystem() {
    const tasksDir = path.join(__dirname);

    logger.info('[TaskRegistry] Scanning for local task handlers in ' + tasksDir);

    const scanDirectory = async (dir: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);

            if (entry.isDirectory()) {
                await scanDirectory(fullPath);
            } else if (entry.isFile() && (entry.name.endsWith('.handler.ts') || entry.name.endsWith('.handler.js'))) {
                try {
                    // Dynamically import the handler module - use file:// URL for Windows compatibility
                    const fileUrl = pathToFileURL(fullPath).href;
                    const module = await import(fileUrl);

                    // Iterate through exports to find classes extending TaskHandler
                    for (const exportedMember of Object.values(module)) {
                        if (typeof exportedMember === 'function' && /^class\s/.test(exportedMember.toString())) {
                            const proto = exportedMember.prototype;
                            // Robust check: either instanceof or has characteristic properties of TaskHandler
                            const isHandler = (proto instanceof TaskHandler) ||
                                (proto && typeof proto.handle === 'function' && 'type' in proto);

                            if (isHandler) {
                                // Instantiate and register
                                const handlerInstance = new (exportedMember as any)();
                                if (handlerInstance.type) {
                                    taskDispatcher.register(handlerInstance);
                                    logger.info(`[TaskRegistry] Auto-registered handler: ${handlerInstance.type} from ${entry.name}`);
                                } else {
                                    logger.warn(`[TaskRegistry] Found handler class in ${entry.name} but it has no 'type' property.`);
                                }
                            }
                        }
                    }
                } catch (error) {
                    logger.error(`[TaskRegistry] Failed to load handler from ${fullPath}:`, error);
                }
            }
        }
    };

    await scanDirectory(tasksDir);
    logger.info(`[TaskRegistry] Initialization complete.`);
}
