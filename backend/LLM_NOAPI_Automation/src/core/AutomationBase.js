/**
 * AutomationBase — Abstract base class for every automation plugin.
 *
 * Each plugin in /automations/<name>/index.js MUST extend this class
 * and implement the execute() method.
 *
 * Plugin contract:
 *   execute(action, payload, workerIndex) → Promise<{ success, data?, error? }>
 *
 * Example actions per plugin type:
 *   Chat LLMs  →  'chat'
 *   WhatsApp   →  'send_message', 'get_chats', 'get_messages'
 *   Gmail      →  'send_email', 'get_inbox', 'search'
 *   Telegram   →  'send_message', 'get_updates'
 */

const browserManager = require('./BrowserManager');
const path = require('path');
const fs = require('fs');

class AutomationBase {
    /**
     * @param {string} name - Must match the /automations/<name>/ folder name
     */
    constructor(name) {
        if (new.target === AutomationBase) {
            throw new Error('AutomationBase is abstract — extend it, do not instantiate directly.');
        }
        this.name = name;
        this.browserManager = browserManager;

        // Auto-load selectors.json from the plugin's own folder
        const selectorsPath = path.join(__dirname, '..', 'automations', name, 'selectors.json');
        this.selectors = fs.existsSync(selectorsPath)
            ? JSON.parse(fs.readFileSync(selectorsPath, 'utf8'))
            : {};
    }

    /**
     * Get a Playwright page for this automation target from the shared browser.
     * The page is tied to (workerIndex, this.name).
     *
     * @param {number} [workerIndex=0]
     * @returns {Promise<import('playwright').Page>}
     */
    async getPage(workerIndex = 0) {
        return this.browserManager.getPage(this.name, workerIndex);
    }

    /**
     * Convenience: navigate the page to the automation's URL if not already there.
     * Uses this.selectors.url (must be defined in selectors.json).
     *
     * @param {import('playwright').Page} page
     * @param {string} [waitForSelector] - CSS selector to wait for after navigation
     */
    async ensurePage(page, waitForSelector = null) {
        const url = this.selectors.url;
        if (!url) throw new Error(`[${this.name}] selectors.json is missing "url".`);

        const currentUrl = page.url();
        if (currentUrl === 'about:blank' || !currentUrl.includes(new URL(url).hostname)) {
            await page.goto(url);
        }

        if (waitForSelector) {
            try {
                await page.waitForSelector(waitForSelector, { timeout: 30000 });
            } catch {
                throw new Error(`[${this.name}] Timed out waiting for "${waitForSelector}". Are you logged in?`);
            }
        }
    }

    /**
     * Internal execution wrapper that handles locking.
     * Subclasses should NOT override this, but implement _execute instead.
     */
    async execute(action, payload, workerIndex = 0) {
        const release = await this.browserManager.acquireLock(this.name, workerIndex);
        try {
            // Add a global safety timeout (90 seconds) to ensure locks are ALWAYS released eventually
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => {
                    const err = new Error(`[${this.name}] Action "${action}" timed out after 90 seconds (Automation Safety).`);
                    err.isTimeout = true;
                    reject(err);
                }, 90000);
            });

            return await Promise.race([
                this._execute(action, payload, workerIndex),
                timeoutPromise
            ]);
        } finally {
            release();
        }
    }

    /**
     * Abstract primary execution logic. Subclasses MUST override this.
     */
    async _execute(action, payload, workerIndex = 0) {
        throw new Error(`[${this.name}] _execute() is not implemented. Subclass must override it.`);
    }

    /**
     * Returns the list of actions this plugin supports.
     * Override in subclass to advertise capabilities.
     * @returns {string[]}
     */
    getSupportedActions() {
        return [];
    }

    /**
     * Returns metadata about this plugin for the /v1/models endpoint.
     * @returns {{ id: string, object: string, actions: string[] }}
     */
    getMetadata() {
        return {
            id: this.name,
            object: 'automation',
            actions: this.getSupportedActions()
        };
    }
}

module.exports = AutomationBase;
