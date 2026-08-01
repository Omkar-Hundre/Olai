const AutomationBase = require('../../core/AutomationBase');

module.exports = class ArxivAutomation extends AutomationBase {

  async _execute(action, payload, workerIndex) {
    const page = await this.getPage(workerIndex);

    if (action === 'search') {
      return await this.searchPapers(page, payload);
    }

    if (action === 'get_details') {
      return await this.getPaperDetails(page, payload);
    }

    throw new Error(`Unsupported action: ${action}`);
  }

  async searchPapers(page, payload) {
    const query = payload.query;

    await page.goto('https://arxiv.org/', { waitUntil: 'domcontentloaded' });

    // Fill search box
    try {
      await page.fill('#query', query);
    } catch (e) {
      try {
        await page.fill('input[name="query"]', query);
      } catch (err) {
        const found = await this.discoverAndClick(page, 'the search input field');
        if (!found.success) throw new Error('Search input not found.');
        await page.keyboard.type(query);
      }
    }

    // Click search button with fallback
    try {
      await page.click('button:has-text("Search"), input[type="submit"][value*="Search"], input[type="button"][value*="Search"]');
    } catch (e) {
      const result = await this.discoverAndClick(page, 'the Search button');
      if (!result.success) throw new Error('Could not find Search button.');
    }

    await page.waitForLoadState('networkidle');

    const results = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('li.arxiv-result'));
      return items.slice(0, 5).map(el => {
        const title = el.querySelector('p.title')?.innerText?.trim() || '';
        const link = el.querySelector('p.title a')?.href || '';
        const authors = el.querySelector('p.authors')?.innerText || '';
        const abstract = el.querySelector('span.abstract-full')?.innerText || '';

        return { title, link, authors, abstract };
      });
    });

    return { results };
  }

  async getPaperDetails(page, payload) {
    const url = payload.url;

    if (!url) throw new Error('Paper URL is required.');

    await page.goto(url, { waitUntil: 'domcontentloaded' });

    await page.waitForLoadState('networkidle');

    const details = await page.evaluate(() => {
      const title = document.querySelector('h1.title')?.innerText?.replace('Title:', '').trim() || '';
      const authors = document.querySelector('.authors')?.innerText || '';
      const abstract = document.querySelector('blockquote.abstract')?.innerText?.replace('Abstract:', '').trim() || '';
      const pdf = document.querySelector('a[href*="/pdf/"]')?.href || '';

      return { title, authors, abstract, pdf };
    });

    return details;
  }
};