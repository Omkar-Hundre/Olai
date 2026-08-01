/**
 * BrowserManager — Single shared Playwright browser with tab metadata tracking.
 *
 * Architecture:
 *   - 1 browser per worker index (agent)
 *   - Lazy-init: browser only opens on first request, NOT at startup
 *   - 1 tab per (workerIndex, automationName) pair
 *   - tabStatus map tracks what each tab is currently doing
 *
 * Tab Status Shape:
 *   { status: 'idle'|'busy'|'error', action: string|null, startedAt: Date|null, lastUsedAt: Date }
 */

const { chromium } = require('playwright');
const path = require('path');
const config = require('./config');

class BrowserManager {
    constructor() {
        // Map<workerIndex, { context: BrowserContext, pages: Map<automationName, Page> }>
        this.workers = new Map();

        // Map<"workerIndex:automationName", TabStatus>
        this.tabStatus = new Map();

        // Map<"workerIndex:automationName", Promise> - for mutual exclusion
        this.tabLocks = new Map();
        
        // Map<"workerIndex:automationName", number> - track how many are waiting
        this.lockQueues = new Map();
    }

    // ─── Mutex Locking ────────────────────────────────────────────────────────

    /**
     * Acquisition of an exclusive lock for a specific (worker, automation) tab.
     * Use this to ensure only one request interacts with the page at a time.
     * @returns {Promise<Function>} A release function to be called when done.
     */
    async acquireLock(automationName, workerIndex = 0) {
        const key = this._tabKey(automationName, workerIndex);
        
        // LIMIT: If there's already someone waiting in line, don't add more.
        // This prevents infinite backlogs.
        const currentQueue = this.lockQueues.get(key) || 0;
        if (currentQueue > 0) {
            console.warn(`[BrowserManager] REJECTED lock for "${key}": Queue is full (${currentQueue} waiting).`);
            const err = new Error(`Resource "${automationName}" is busy. Please try again in a moment.`);
            err.statusCode = 429;
            throw err;
        }

        // Initialize the lock chain if first time
        if (!this.tabLocks.has(key)) {
            this.tabLocks.set(key, Promise.resolve());
            this.lockQueues.set(key, 0);
        }

        const currentLock = this.tabLocks.get(key);
        this.lockQueues.set(key, currentQueue + 1);

        let releaseFn;
        const nextPromise = new Promise(resolve => {
            releaseFn = resolve;
        });

        // Chain the next lock
        this.tabLocks.set(key, currentLock.then(() => nextPromise));

        try {
            // Wait for previous operations to finish
            await currentLock;
            console.log(`[BrowserManager] Lock ACQUIRED for "${key}"`);
            
            return () => {
                console.log(`[BrowserManager] Lock RELEASED for "${key}"`);
                const remaining = (this.lockQueues.get(key) || 1) - 1;
                this.lockQueues.set(key, Math.max(0, remaining));
                releaseFn();
            };
        } catch (err) {
            const remaining = (this.lockQueues.get(key) || 1) - 1;
            this.lockQueues.set(key, Math.max(0, remaining));
            releaseFn();
            throw err;
        }
    }

    // ─── Status Helpers ───────────────────────────────────────────────────────

    _tabKey(automationName, workerIndex) {
        return `${workerIndex}:${automationName}`;
    }

    setTabBusy(automationName, workerIndex, action, prompt = null) {
        this.tabStatus.set(this._tabKey(automationName, workerIndex), {
            status: 'busy',
            action,
            prompt: prompt ? prompt.substring(0, 120) : null, // Store first 120 chars only
            startedAt: new Date(),
            lastUsedAt: new Date(),
        });
    }

    setTabIdle(automationName, workerIndex) {
        const key = this._tabKey(automationName, workerIndex);
        const existing = this.tabStatus.get(key);
        this.tabStatus.set(key, {
            status: 'idle',
            action: null,
            prompt: null,
            startedAt: null,
            lastUsedAt: existing?.lastUsedAt || new Date(),
        });
    }

    setTabError(automationName, workerIndex, errorMessage) {
        const key = this._tabKey(automationName, workerIndex);
        this.tabStatus.set(key, {
            status: 'error',
            action: null,
            prompt: null,
            error: errorMessage,
            startedAt: null,
            lastUsedAt: new Date(),
        });
    }

    getTabStatus(automationName, workerIndex) {
        return this.tabStatus.get(this._tabKey(automationName, workerIndex)) || {
            status: 'not_initialized',
            action: null,
            lastUsedAt: null,
        };
    }

    // ─── Worker (Browser) Management ─────────────────────────────────────────

    /**
     * Get (or lazily create) the browser context for a given worker index.
     * Worker 0 → universal_profile, Worker N → profile_N
     */
    async _getWorker(workerIndex) {
        if (this.workers.has(workerIndex)) {
            return this.workers.get(workerIndex);
        }

        const profileName = workerIndex === 0 ? 'universal_profile' : `profile_${workerIndex}`;
        const userDataDir = path.join(config.userDataDir, profileName);
        const headless = config.headless;

        console.log(`[BrowserManager] Launching Agent ${workerIndex} (${headless ? 'Background' : 'GUI'}): ${userDataDir}`);

        const context = await chromium.launchPersistentContext(userDataDir, {
            headless,
            acceptDownloads: true,
            args: ['--disable-blink-features=AutomationControlled'],
        });

        context.setDefaultNavigationTimeout(300000);
        context.setDefaultTimeout(300000);

        const worker = { context, pages: new Map(), pageLocks: new Map() };
        this.workers.set(workerIndex, worker);

        context.on('close', () => {
            console.log(`[BrowserManager] Agent ${workerIndex} closed.`);
            this.workers.delete(workerIndex);
        });

        return worker;
    }

    // ─── Page Access ─────────────────────────────────────────────────────────

    /**
     * Get the Playwright Page for a given automation + worker index.
     * Creates a new tab if it doesn't exist yet (lazy).
     *
     * @param {string} automationName - e.g. 'chatgpt', 'whatsapp'
     * @param {number} [workerIndex=0]
     * @param {string} [url] - URL to navigate to if creating a new tab
     * @returns {Promise<import('playwright').Page>}
     */
    async getPage(automationName, workerIndex = 0, url = null) {
        const worker = await this._getWorker(workerIndex);

        // Check if page already exists
        const existing = worker.pages.get(automationName);
        if (existing && !existing.isClosed()) {
            return existing;
        }

        // ─── ATOMIC LOCK ───
        // If another request is already opening this page, wait for it
        if (worker.pageLocks.has(automationName)) {
            console.log(`[BrowserManager] Waiting for lock on "${automationName}" (worker ${workerIndex})...`);
            return await worker.pageLocks.get(automationName);
        }

        // Create the page and store the promise in the lock map
        const pagePromise = (async () => {
            try {
                console.log(`[BrowserManager] Creating new tab for "${automationName}" (worker ${workerIndex})...`);
                const page = await worker.context.newPage();
                if (url) {
                    await page.goto(url);
                }
                worker.pages.set(automationName, page);
                this.setTabIdle(automationName, workerIndex);

                page.on('close', () => {
                    worker.pages.delete(automationName);
                    this.tabStatus.delete(this._tabKey(automationName, workerIndex));
                });

                return page;
            } finally {
                // Clear the lock once the page is ready (or failed)
                worker.pageLocks.delete(automationName);
            }
        })();

        worker.pageLocks.set(automationName, pagePromise);
        return await pagePromise;
    }

    // ─── GUI Helpers ─────────────────────────────────────────────────────────

    /**
     * Open a specific worker's browser for manual login.
     * Creates the browser if not yet open.
     */
    async showGui(workerIndex = 0) {
        await this._getWorker(workerIndex);
        console.log(`[BrowserManager] Agent ${workerIndex} GUI is now visible.`);
    }

    // ─── Status ──────────────────────────────────────────────────────────────

    getStatus() {
        const agents = {};

        for (const [idx, worker] of this.workers) {
            const tabs = {};
            for (const [name] of worker.pages) {
                tabs[name] = this.getTabStatus(name, idx);
            }
            agents[idx] = { tabs };
        }

        // Include tabStatus for non-initialized but known tabs
        const knownTabs = {};
        for (const [key, status] of this.tabStatus) {
            knownTabs[key] = status;
        }

        return {
            agents,
            tabStatus: knownTabs,
            activeWorkers: this.workers.size,
            headless: config.headless,
        };
    }

    // ─── Cleanup ─────────────────────────────────────────────────────────────

    async closeAll() {
        for (const [idx, worker] of this.workers) {
            try { await worker.context.close(); } catch { }
        }
        this.workers.clear();
        this.tabStatus.clear();
    }
}

module.exports = new BrowserManager();
