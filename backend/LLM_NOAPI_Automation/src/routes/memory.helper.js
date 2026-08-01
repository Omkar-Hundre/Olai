/**
 * Memory Helper — Context retrieval & storage for prompt augmentation.
 * Wraps the ChromaDB + Llama memory service (http://localhost:6548).
 *
 * Memory is DISABLED by default (config.memory.enabled = false).
 * Set `enabled: true` in src/core/config.js to activate.
 */

const config = require('../core/config');

const MEMORY_URL = config.memory.serviceUrl || 'http://localhost:6548';
const MAX_CONTEXT = config.memory.maxContextChars || 30000;
const MAX_SESSION = config.memory.maxSessionHistory || 5;

// Short-term in-memory buffer (last N interactions)
const sessionHistory = [];

async function retrieveContext(query) {
    try {
        const res = await fetch(`${MEMORY_URL}/retrieve`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query })
        });
        if (res.ok) {
            const data = await res.json();
            return data.context || '';
        }
    } catch { /* Memory service unavailable — non-fatal */ }
    return '';
}

async function storeInteraction(query, response) {
    if (!config.memory.enabled || !response) return;

    sessionHistory.push({ query, response });
    if (sessionHistory.length > MAX_SESSION) sessionHistory.shift();

    try {
        await fetch(`${MEMORY_URL}/store`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, response })
        });
    } catch { /* Non-fatal */ }
}

async function augmentPrompt(prompt) {
    if (!config.memory.enabled) return prompt;

    const ltContext = await retrieveContext(prompt);
    const stContext = sessionHistory
        .map(h => `User: ${h.query}\nAssistant: ${h.response}`)
        .join('\n\n');

    const sysHeader = '[System: You have cross-model memory. Use context for continuity.]\n\n';
    const footer = `\n\nUser Query: ${prompt}`;
    const available = MAX_CONTEXT - sysHeader.length - footer.length;

    let context = '';

    if (ltContext) {
        const sessionSection = stContext ? `### RECENT SESSION:\n${stContext}\n\n` : '';
        const memHeader = '### PAST MEMORIES:\n';
        const combined = sessionSection + memHeader + ltContext;

        context = combined.length <= available
            ? combined + '\n\n'
            : sessionSection.length <= available
                ? sessionSection + memHeader + ltContext.substring(0, available - sessionSection.length - memHeader.length) + '…\n\n'
                : sessionSection.substring(0, available) + '\n\n';
    } else if (stContext) {
        const section = `### RECENT SESSION:\n${stContext}\n\n`;
        context = section.length <= available ? section : `### RECENT SESSION:\n…${stContext.slice(-(available - 30))}\n\n`;
    }

    return sysHeader + context + footer;
}

module.exports = { augmentPrompt, storeInteraction };
