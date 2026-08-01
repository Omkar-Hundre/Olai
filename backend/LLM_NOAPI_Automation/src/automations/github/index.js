const AutomationBase = require('../../core/AutomationBase');

class GitHubAutomation extends AutomationBase {
    constructor() {
        super('github');
    }

    getSupportedActions() {
        return ['list_repos', 'get_issues'];
    }

    async _execute(action, payload, workerIndex) {
        switch (action) {
            case 'list_repos': return await this._listRepos(payload, workerIndex);
            case 'get_issues': return await this._getIssues(payload, workerIndex);
            default:
                return { success: false, error: `Unknown GitHub action: ${action}` };
        }
    }

    async _listRepos({ username }, workerIndex) {
        const page = await this.getPage(workerIndex);
        const url = `https://github.com/${username}?tab=repositories`;
        
        await page.goto(url);
        // Wait for repo list or a specific repo item
        try {
            await page.waitForSelector('[itemprop="name codeRepository"]', { timeout: 10000 });
        } catch (e) {
            return { success: false, error: "Could not find repositories. Is the username correct?" };
        }

        const repos = await page.$$eval('[itemprop="name codeRepository"]', elements => 
            elements.map(el => el.innerText.trim())
        );

        return { 
            success: true, 
            data: { 
                repos, 
                text: `Found ${repos.length} repositories for ${username}: ${repos.join(', ')}` 
            } 
        };
    }

    async _getIssues({ repo }, workerIndex) {
        const page = await this.getPage(workerIndex);
        const url = `https://github.com/${repo}/issues`;
        
        await page.goto(url);
        
        try {
            await page.waitForSelector('.js-issue-row', { timeout: 10000 });
        } catch (e) {
            // Check if no issues found
            const noIssues = await page.$('.blankslate');
            if (noIssues) {
                return { success: true, data: { issues: [], text: "No open issues found for this repository." } };
            }
            return { success: false, error: "Cloud not load issues. Check repo name (owner/repo)." };
        }

        const issues = await page.$$eval('.js-issue-row .js-navigation-open[id^="issue_"]', elements => 
            elements.map(el => el.innerText.trim())
        );

        return { 
            success: true, 
            data: { 
                issues, 
                text: `Found ${issues.length} open issues in ${repo}:\n${issues.join('\n')}` 
            } 
        };
    }
}

module.exports = GitHubAutomation;
