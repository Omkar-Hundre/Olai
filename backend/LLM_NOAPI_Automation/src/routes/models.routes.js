/**
 * Models Routes — Discovery and metadata endpoints
 *
 *  GET /v1/models         — All loaded automation plugins (backward compat)
 *  GET /v1/automations    — Same as above, richer format with supported actions
 */

const express = require('express');
const pluginLoader = require('../core/PluginLoader');

const router = express.Router();

// Backward-compatible /v1/models — returns list matching the original shape
router.get('/models', (req, res) => {
    res.json({
        data: pluginLoader.getNames().map(id => ({ id, object: 'model' }))
    });
});

// Rich metadata endpoint — includes supported actions per automation
router.get('/automations', (req, res) => {
    res.json({
        data: pluginLoader.getAllMetadata()
    });
});

module.exports = router;
