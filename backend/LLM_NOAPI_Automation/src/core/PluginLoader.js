/**
 * PluginLoader — Auto-discovers and registers all automation plugins.
 *
 * Scans src/automations/ and loads every folder that contains an index.js.
 * Access plugins via PluginLoader.get('chatgpt') etc.
 *
 * Usage:
 *   await PluginLoader.loadAll();          // Call once at startup
 *   const plugin = PluginLoader.get('gemini');
 *   const result = await plugin.execute('chat', payload, workerIndex);
 */

const fs = require('fs');
const path = require('path');

const AUTOMATIONS_DIR = path.join(__dirname, '..', 'automations');

class PluginLoader {
    constructor() {
        /** @type {Map<string, import('./AutomationBase')>} */
        this.plugins = new Map();
    }

    /**
     * Scan the /automations/ directory and load every valid plugin.
     * Safe to call multiple times — only loads new plugins on re-scan.
     */
    loadAll() {
        if (!fs.existsSync(AUTOMATIONS_DIR)) {
            console.warn('[PluginLoader] /automations/ directory not found. Creating it.');
            fs.mkdirSync(AUTOMATIONS_DIR, { recursive: true });
            return;
        }

        const entries = fs.readdirSync(AUTOMATIONS_DIR, { withFileTypes: true });
        const discovered = [];

        for (const entry of entries) {
            if (!entry.isDirectory()) continue;

            const pluginName = entry.name;
            const indexPath = path.join(AUTOMATIONS_DIR, pluginName, 'index.js');

            if (!fs.existsSync(indexPath)) {
                console.warn(`[PluginLoader] Skipping "${pluginName}" — no index.js found.`);
                continue;
            }

            if (this.plugins.has(pluginName)) continue; // Already loaded

            try {
                const PluginClass = require(indexPath);
                const instance = new PluginClass();
                this.plugins.set(pluginName, instance);
                discovered.push(pluginName);
            } catch (err) {
                console.error(`[PluginLoader] Failed to load plugin "${pluginName}":`, err.message);
            }
        }

        if (discovered.length > 0) {
            console.log(`[PluginLoader] Discovered ${discovered.length} automation(s): ${discovered.join(', ')}`);
        } else {
            console.log('[PluginLoader] No new automations discovered.');
        }
    }

    /**
     * Get a loaded plugin by name.
     * @param {string} name - Plugin name (matches folder name in /automations/)
     * @returns {import('./AutomationBase')}
     */
    get(name) {
        const plugin = this.plugins.get(name.toLowerCase());
        if (!plugin) {
            throw new Error(`Automation "${name}" not found. Available: ${[...this.plugins.keys()].join(', ')}`);
        }
        return plugin;
    }

    /**
     * Check if a plugin is loaded.
     * @param {string} name
     */
    has(name) {
        return this.plugins.has(name.toLowerCase());
    }

    /**
     * Get metadata for all loaded plugins (for /v1/models and /v1/automations).
     * @returns {Array<{ id: string, object: string, actions: string[] }>}
     */
    getAllMetadata() {
        return [...this.plugins.values()].map(p => p.getMetadata());
    }

    /**
     * Get all loaded plugin names.
     * @returns {string[]}
     */
    getNames() {
        return [...this.plugins.keys()];
    }
}

// Export a singleton
module.exports = new PluginLoader();
