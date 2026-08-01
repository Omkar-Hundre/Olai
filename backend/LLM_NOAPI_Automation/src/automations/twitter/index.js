const AutomationBase = require('../../core/AutomationBase');

class TwitterAutomation extends AutomationBase {
    constructor() {
        super('twitter');
    }

    getSupportedActions() {
        return ['get_trends', 'post_tweet'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'get_trends': return await this._getTrends(payload, workerIndex);
            case 'post_tweet': return await this._postTweet(payload, workerIndex);
            default:
                return { success: false, error: `Unknown Twitter action: ${action}` };
        }
    }

    async _getTrends(payload, workerIndex) {
        const page = await this.getPage(workerIndex);
        await page.goto('https://twitter.com/explore/tabs/trending');
        
        try {
            await page.waitForSelector('[data-testid="trend"]', { timeout: 15000 });
        } catch (e) {
            return { success: false, error: "Could not load trends. Are you logged in? (Twitter often requires login for trends now)" };
        }

        const trends = await page.$$eval('[data-testid="trend"]', elements => 
            elements.slice(0, 10).map(el => el.innerText.trim().split('\n')[1] || el.innerText.trim())
        );

        return { 
            success: true, 
            data: { 
                trends, 
                text: `Top 10 Trends:\n${trends.join('\n')}` 
            } 
        };
    }

    async _postTweet({ text }, workerIndex) {
        const page = await this.getPage(workerIndex);
        await page.goto('https://twitter.com/home');
        
        try {
            await page.waitForSelector('div[data-testid="tweetTextarea_0"]', { timeout: 15000 });
        } catch (e) {
            return { success: false, error: "Could not find tweet input. Please ensure you are logged in." };
        }

        await page.fill('div[data-testid="tweetTextarea_0"]', text);
        await page.click('div[data-testid="tweetButtonInline"]');

        return { 
            success: true, 
            data: { 
                posted: true, 
                text: `Successfully posted tweet: ${text}` 
            } 
        };
    }
}

module.exports = TwitterAutomation;
