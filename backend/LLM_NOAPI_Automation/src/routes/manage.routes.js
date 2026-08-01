/**
 * Manage Routes — Browser & worker management endpoints
 *
 *  GET  /v1/manage/open?profile=<index>   — Open a browser window for manual login
 *  GET  /v1/workers/status                — Current browser/tab status
 *  POST /v1/automations/reload            — Hot-reload all automation plugins (no restart)
 */

const express = require('express');
const browserManager = require('../core/BrowserManager');
const pluginLoader = require('../core/PluginLoader');

const router = express.Router();

// Open a specific worker profile for manual login
router.get('/manage/open', async (req, res) => {
    const profileIndex = parseInt(req.query.profile || '0', 10);
    try {
        await browserManager.showGui(profileIndex);
        res.json({
            message: `Agent ${profileIndex} browser is now open.`,
            hint: `Log in to all required accounts in this window, then it's ready for automation.`
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Return current tab/worker status with metadata
router.get('/workers/status', (req, res) => {
    res.json(browserManager.getStatus());
});

// Hot-reload all automation plugins without restarting the server process
router.post('/automations/reload', (req, res) => {
    try {
        pluginLoader.loadAll();
        res.json({
            success: true,
            automations: pluginLoader.getNames(),
            message: `Reloaded ${pluginLoader.getNames().length} automation(s): ${pluginLoader.getNames().join(', ')}`,
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

module.exports = router;
