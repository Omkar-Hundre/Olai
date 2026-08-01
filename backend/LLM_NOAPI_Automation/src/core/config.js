/**
 * Global configuration for LLM_NOAPI_Automation.
 * Plugin-specific selectors live in each automation's own selectors.json.
 */

const path = require('path');

module.exports = {
    // Express server port
    port: 6547,

    // Playwright browser settings
    headless: false,                                                         // Always visible (prevents timeout issues)
    userDataDir: path.join(__dirname, '..', '..', 'browser_data'),          // Persistent login profiles

    // RAG / session memory (set to true to enable ChromaDB + Llama memory)
    memory: {
        enabled: false,
        serviceUrl: 'http://localhost:6548',
        maxContextChars: 30000,
        maxSessionHistory: 5,
    },

    // Max parallel workers (browser windows). Keep at 1 for single-browser mode.
    // Increase only if you have set up extra profiles via npm run setup-profiles.
    maxWorkers: 1,
};
