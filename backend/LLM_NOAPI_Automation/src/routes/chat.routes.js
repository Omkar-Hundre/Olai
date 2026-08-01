/**
 * Chat Routes — /v1/chat/completions and /v1/orchestrate
 *
 * These routes are backward-compatible with the original API surface.
 * Internally they route through the PluginLoader → automation plugin.
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const pluginLoader = require('../core/PluginLoader');
const config = require('../core/config');
const { augmentPrompt, storeInteraction } = require('./memory.helper');

const router = express.Router();

// Multer — temp file storage for image uploads
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, path.join(__dirname, '..', '..', 'uploads')),
        filename: (req, file, cb) => cb(null, `${Date.now()}${path.extname(file.originalname)}`),
    }),
});

// ─── POST /v1/chat/completions ────────────────────────────────────────────────
// Single chat call to one LLM model.
router.post('/chat/completions', upload.array('files', 10), async (req, res) => {
    const { model, prompt } = req.body;
    const filePaths = req.files ? req.files.map(f => f.path) : [];

    if (!model || !prompt) {
        return res.status(400).json({ error: 'Missing "model" or "prompt".' });
    }

    if (!pluginLoader.has(model)) {
        return res.status(404).json({ error: `Model "${model}" not found. Available: ${pluginLoader.getNames().join(', ')}` });
    }

    try {
        const finalPrompt = await augmentPrompt(prompt);
        const plugin = pluginLoader.get(model);
        const result = await plugin.execute('chat', { prompt: finalPrompt, filePaths }, 0);

        if (!result.success) return res.status(500).json({ error: result.error });

        storeInteraction(prompt, result.data.text).catch(console.error);
        res.json({ model, ...result.data });
    } catch (err) {
        console.error('[chat/completions]', err);
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /v1/orchestrate ─────────────────────────────────────────────────────
// Multi-agent orchestration. Tasks queue if workers > config.maxWorkers.
router.post('/orchestrate', express.json(), async (req, res) => {
    const { tasks } = req.body;

    if (!Array.isArray(tasks) || tasks.length === 0) {
        return res.status(400).json({ error: 'Missing or invalid "tasks" array.' });
    }

    // Expand quantity into individual work units
    const workUnits = tasks.flatMap(task =>
        Array.from({ length: task.quantity || 1 }, () => ({
            model: task.model,
            originalPrompt: task.prompt,
            filePaths: task.filePaths || [],
        }))
    );

    const MAX = config.maxWorkers;
    const allResults = [];

    try {
        for (let i = 0; i < workUnits.length; i += MAX) {
            const batch = workUnits.slice(i, i + MAX);
            const batchNum = Math.floor(i / MAX) + 1;
            const totalBatches = Math.ceil(workUnits.length / MAX);
            console.log(`[Orchestrate] Batch ${batchNum}/${totalBatches}: ${batch.length} tasks`);

            // Augment prompts
            for (const unit of batch) {
                unit.augmentedPrompt = await augmentPrompt(unit.originalPrompt);
            }

            // Assign worker indices per model (0-based within batch)
            const modelCounts = {};
            for (const unit of batch) {
                const idx = modelCounts[unit.model] || 0;
                unit.workerIndex = idx;
                modelCounts[unit.model] = idx + 1;
            }

            // Execute in parallel
            const batchResults = await Promise.all(batch.map(async unit => {
                try {
                    if (!pluginLoader.has(unit.model)) throw new Error(`Unknown model: ${unit.model}`);
                    const plugin = pluginLoader.get(unit.model);
                    const result = await plugin.execute('chat', {
                        prompt: unit.augmentedPrompt,
                        filePaths: unit.filePaths
                    }, unit.workerIndex);

                    if (result.success) {
                        storeInteraction(unit.originalPrompt, result.data.text).catch(console.error);
                    }

                    return {
                        model: unit.model,
                        workerIndex: unit.workerIndex,
                        status: result.success ? 'success' : 'error',
                        ...(result.success ? result.data : { error: result.error })
                    };
                } catch (err) {
                    return { model: unit.model, workerIndex: unit.workerIndex, status: 'error', error: err.message };
                }
            }));

            allResults.push(...batchResults);
        }

        res.json({ results: allResults });
    } catch (err) {
        console.error('[orchestrate]', err);
        res.status(500).json({ error: err.message });
    }
});

// ─── POST /v1/execute ─────────────────────────────────────────────────────────
// Generic execute endpoint — works for ALL automation plugins (chat, whatsapp, gmail, etc.)
router.post('/execute', express.json(), async (req, res) => {
    const { automation, action, payload = {}, workerIndex = 0 } = req.body;

    if (!automation || !action) {
        return res.status(400).json({ error: 'Missing "automation" or "action".' });
    }

    if (!pluginLoader.has(automation)) {
        return res.status(404).json({
            error: `Automation "${automation}" not found.`,
            available: pluginLoader.getNames()
        });
    }

    try {
        const plugin = pluginLoader.get(automation);
        const result = await plugin.execute(action, payload, workerIndex);
        res.json(result);
    } catch (err) {
        console.error(`[execute] ${automation}.${action}`, err);
        const status = err.statusCode || 500;
        res.status(status).json({ success: false, error: err.message });
    }
});

module.exports = router;
