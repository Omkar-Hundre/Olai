/**
 * LLM_NOAPI_Automation — Server Entry Point
 *
 * This file is intentionally thin. It only:
 *   1. Creates the Express app
 *   2. Loads all automation plugins via PluginLoader
 *   3. Registers route files
 *   4. Starts the memory service (optional)
 *   5. Listens on the configured port
 *
 * Business logic lives in:
 *   - src/automations/<name>/index.js  (per-automation logic)
 *   - src/routes/*.routes.js           (request/response handling)
 *   - src/core/                        (BrowserManager, PluginLoader, etc.)
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const config = require('./core/config');
const pluginLoader = require('./core/PluginLoader');

const app = express();
app.use(cors());
app.use(express.json());

// ─── Request Logging ────────────────────────────────────────────────────────
app.use((req, res, next) => {
    if (req.method !== 'GET') {
        console.log(`[HTTP] ${req.method} ${req.url} - Payload:`, JSON.stringify(req.body).substring(0, 200));
    }
    next();
});

// ─── Malformed JSON guard ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({ error: 'Invalid JSON format' });
    }
    next();
});

// ─── Ensure uploads dir ───────────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ─── Load Plugins ─────────────────────────────────────────────────────────────
pluginLoader.loadAll();

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/v1', require('./routes/chat.routes'));
app.use('/v1', require('./routes/manage.routes'));
app.use('/v1', require('./routes/models.routes'));

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        automations: pluginLoader.getNames(),
        timestamp: new Date().toISOString(),
    });
});

// ─── Memory Service (optional Python process) ─────────────────────────────────
let memoryProcess = null;

function startMemoryService() {
    if (!config.memory.enabled) return;

    const memoryPath = path.join(__dirname, 'memory_service', 'app.py');
    if (!fs.existsSync(memoryPath)) {
        console.warn('[Memory] app.py not found — skipping memory service.');
        return;
    }

    console.log('[Memory] Starting ChromaDB memory service…');
    memoryProcess = spawn('python', [memoryPath], { stdio: 'inherit', shell: true });

    memoryProcess.on('error', err => console.error('[Memory] Failed to start:', err.message));
    memoryProcess.on('exit', code => {
        if (code !== 0 && code !== null) {
            console.warn(`[Memory] Exited (code ${code}). Restarting in 5s…`);
            setTimeout(startMemoryService, 5000);
        }
    });

    process.on('exit', () => memoryProcess?.kill());
}

// ─── Start ────────────────────────────────────────────────────────────────────
const server = app.listen(config.port, () => {
    console.log('\n' + '='.repeat(60));
    console.log(`  LLM_NOAPI_Automation  →  http://localhost:${config.port}`);
    console.log(`  Automations loaded    →  ${pluginLoader.getNames().join(', ')}`);
    console.log(`  Browser mode          →  ${config.headless ? 'Headless' : 'GUI (visible)'}`);
    console.log(`  Max workers           →  ${config.maxWorkers}`);
    console.log('='.repeat(60) + '\n');

    startMemoryService();
});

server.timeout = 600000; // 10 min timeout for long orchestration requests
