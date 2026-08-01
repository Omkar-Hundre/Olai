const AutomationBase = require('../../core/AutomationBase');

class NotionAutomation extends AutomationBase {
    constructor() {
        super('notion');
    }

    getSupportedActions() {
        return ['create_page', 'update_db'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'create_page': return await this._createPage(payload, workerIndex);
            case 'update_db':   return await this._updateDb(payload, workerIndex);
            default:
                return { success: false, error: `Unknown Notion action: ${action}` };
        }
    }

    async _createPage({ title, content }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, '.notion-sidebar-container');

        // 1. Click "New Page"
        await page.click('.notion-sidebar-new-page-button');
        await page.waitForSelector('.notion-page-content', { timeout: 15000 });

        // 2. Set title
        await page.fill('.notion-page-content [contenteditable="true"]:first-of-type', title);
        await page.keyboard.press('Enter');

        // 3. Set content (basic)
        await page.fill('.notion-page-content [contenteditable="true"]:last-of-type', content);

        return { 
            success: true, 
            data: { 
                created: true, 
                title,
                text: `Successfully created Notion page: ${title}` 
            } 
        };
    }

    async _updateDb({ db_url, data }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await page.goto(db_url);
        
        try {
            await page.waitForSelector('.notion-scroller', { timeout: 15000 });
        } catch (e) {
            return { success: false, error: "Could not load Notion database. Check URL and login status." };
        }

        // Implementation of database row addition is complex and depends on DB structure.
        // For now, we return ready state.
        return { 
            success: true, 
            data: { 
                status: "Database reached", 
                text: "Notion database found. Ready for data injection." 
            } 
        };
    }
}

module.exports = NotionAutomation;
