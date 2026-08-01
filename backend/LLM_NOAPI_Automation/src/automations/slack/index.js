const AutomationBase = require('../../core/AutomationBase');

class SlackAutomation extends AutomationBase {
    constructor() {
        super('slack');
    }

    getSupportedActions() {
        return ['post_message'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'post_message': return await this._postMessage(payload, workerIndex);
            default:
                return { success: false, error: `Unknown Slack action: ${action}` };
        }
    }

    async _postMessage({ channel, text }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, '.p-client_container');

        // 1. Find channel (this is simplified, usually requires Quick Switcher or sidebar traversal)
        // For now, assume they provide a direct URL or we search.
        await page.keyboard.press('Control+k'); // Quick switcher
        await page.waitForSelector('.p-quick_switcher__input', { timeout: 5000 });
        await page.fill('.p-quick_switcher__input', channel);
        await page.keyboard.press('Enter');

        // 2. Type message
        await page.waitForSelector('.ql-editor', { timeout: 15000 });
        await page.fill('.ql-editor', text);
        await page.keyboard.press('Enter');

        return { 
            success: true, 
            data: { 
                sent: true, 
                channel,
                text: `Posted message to ${channel}: ${text}` 
            } 
        };
    }
}

module.exports = SlackAutomation;
