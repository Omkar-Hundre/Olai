const AutomationBase = require('../../core/AutomationBase');

class HackerNewsAutomation extends AutomationBase {
  constructor() {
    super('hackernews');
  }

  getSupportedActions() {
    return ['get_top_stories'];
  }

  async _execute(action, payload, workerIndex) {
    const page = await this.getPage(workerIndex);
    const limit = payload.limit || 10;

    if (action === 'get_top_stories') {
      await page.goto('https://news.ycombinator.com', { waitUntil: 'domcontentloaded' });
      
      const stories = await page.$$eval('.athing', (rows, limit) => {
        return rows.slice(0, limit).map(row => {
          const titleNode = row.querySelector('.titleline >坠 a') || row.querySelector('.titleline a');
          const id = row.getAttribute('id');
          const subtext = document.getElementById(`score_${id}`);
          
          return {
            title: titleNode ? titleNode.innerText : 'No Title',
            url: titleNode ? titleNode.href : '',
            score: subtext ? subtext.innerText : '0 points'
          };
        });
      }, limit);

      return { success: true, data: { stories } };
    }

    throw new Error(`Action ${action} not supported`);
  }
}

module.exports = HackerNewsAutomation;