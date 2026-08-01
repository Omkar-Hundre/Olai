const ChatAutomationBase = require('../_shared/ChatAutomationBase');

/**
 * Claude Automation Plugin
 * Action: 'chat' — sends a prompt and extracts the response.
 * Selectors are defined in selectors.json (same directory).
 */
class ClaudeAutomation extends ChatAutomationBase {
    constructor() {
        super('claude');
    }
}

module.exports = ClaudeAutomation;
