const AutomationBase = require('../../core/AutomationBase');

class LinkedInAutomation extends AutomationBase {
    constructor() {
        super('linkedin');
    }

    getSupportedActions() {
        return ['post_update', 'search_people'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'post_update':   return await this._postUpdate(payload, workerIndex);
            case 'search_people': return await this._searchPeople(payload, workerIndex);
            default:
                return { success: false, error: `Unknown LinkedIn action: ${action}` };
        }
    }

    async _postUpdate({ text }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, '.global-nav__me-photo');

        await page.click('.share-box-feed-entry__trigger');
        await page.waitForSelector('.ql-editor', { timeout: 10000 });
        await page.fill('.ql-editor', text);
        await page.click('.share-actions__post-button');

        return { 
            success: true, 
            data: { 
                posted: true, 
                text: `LinkedIn post shared: ${text}` 
            } 
        };
    }

    async _searchPeople({ query }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page);

        const searchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}`;
        await page.goto(searchUrl);
        
        try {
            await page.waitForSelector('.reusable-search__result-container', { timeout: 15000 });
        } catch (e) {
            return { success: false, error: "Search failed or login required." };
        }

        const results = await page.$$eval('.reusable-search__result-container .entity-result__title-text', elements => 
            elements.map(el => el.innerText.trim().split('\n')[0])
        );

        return { 
            success: true, 
            data: { 
                results, 
                text: `Found ${results.length} people for query "${query}":\n${results.join('\n')}` 
            } 
        };
    }
}

module.exports = LinkedInAutomation;
