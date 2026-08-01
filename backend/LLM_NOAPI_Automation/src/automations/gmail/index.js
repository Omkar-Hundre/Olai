const AutomationBase = require('../../core/AutomationBase');

class GmailAutomation extends AutomationBase {
    constructor() {
        super('gmail', require('./selectors.json'));
    }

    async _execute(action, payload, workerIndex = 0) {
        switch (action) {
            case 'send_email':
                return this.sendEmail(payload, workerIndex);
            case 'get_inbox':
                return this.getInbox(payload, workerIndex);
            case 'search_email':
                return this.searchEmail(payload, workerIndex);
            case 'read_email':
                return this.readEmail(payload, workerIndex);
            default:
                throw new Error(`Unsupported action '${action}' for gmail`);
        }
    }

    async sendEmail(payload, workerIndex) {
        const { to, subject, body } = payload;
        if (!to || !body) throw new Error("Missing 'to' or 'body' in payload");

        const page = await this.getPage(workerIndex);

        // Ensure we are at gmail
        if (!page.url().includes('mail.google.com')) {
            console.log('[Gmail Debug] Navigating to mail.google.com');
            await page.goto(this.selectors.url, { waitUntil: 'domcontentloaded' });
            console.log('[Gmail Debug] Page loaded');
        }

        console.log('[Gmail Debug] Clicking compose button');
        // Click compose
        await page.locator(this.selectors.selectors.composeButton).click();

        console.log('[Gmail Debug] Waiting for To input');
        // Wait for 'To' field
        await page.locator(this.selectors.selectors.toInput).waitFor({ state: 'visible' });

        console.log('[Gmail Debug] Filling To input');
        // Fill 'To'
        await page.locator(this.selectors.selectors.toInput).fill(to);
        await page.keyboard.press('Enter'); // lock in the email

        // Fill 'Subject'
        if (subject) {
            console.log('[Gmail Debug] Filling Subject');
            await page.locator(this.selectors.selectors.subjectInput).fill(subject);
        }

        console.log('[Gmail Debug] Filling Body');
        // Fill 'Body'
        await page.locator(this.selectors.selectors.bodyInput).fill(body);

        console.log('[Gmail Debug] Clicking Send button');
        // Click Send
        await page.locator(this.selectors.selectors.sendButton).click();

        console.log('[Gmail Debug] Waiting 2s for send to complete');
        // Wait for send to complete
        await page.waitForTimeout(2000);

        return { status: 'Message sent successfully' };
    }

    async getInbox(payload, workerIndex) {
        const limit = payload.limit || 10;
        let page;
        try {
            page = await this.getPage(workerIndex);
        } catch (e) {
            console.error("Failed to get page:", e);
            throw e;
        }

        if (!page.url().includes('mail.google.com')) {
            await page.goto(this.selectors.url, { waitUntil: 'domcontentloaded' });
        }

        // Check if we are not in inbox and need to go back
        const backBtn = page.locator(this.selectors.selectors.backToInboxButton);
        if (await backBtn.isVisible().catch(() => false)) {
            await backBtn.click();
            await page.waitForTimeout(1000);
        }

        await page.locator(this.selectors.selectors.emailRow).first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => null);

        const rows = page.locator(this.selectors.selectors.emailRow);
        const count = await rows.count();
        const emails = [];

        for (let i = 0; i < Math.min(count, limit); i++) {
            const row = rows.nth(i);
            const isUnread = await row.getAttribute('class').then(c => c.includes('zE')).catch(() => false);

            const senderLoc = this.selectors.selectors.senderInRow ? row.locator(this.selectors.selectors.senderInRow) : null;
            const sender = senderLoc && await senderLoc.count() ? await senderLoc.first().innerText() : '';

            const subjectLoc = this.selectors.selectors.subjectInRow ? row.locator(this.selectors.selectors.subjectInRow) : null;
            const subject = subjectLoc && await subjectLoc.count() ? await subjectLoc.first().innerText() : '';

            const snippetLoc = this.selectors.selectors.snippetInRow ? row.locator(this.selectors.selectors.snippetInRow) : null;
            const snippet = snippetLoc && await snippetLoc.count() ? await snippetLoc.first().innerText() : '';

            const dateLoc = this.selectors.selectors.dateInRow ? row.locator(this.selectors.selectors.dateInRow) : null;
            const date = dateLoc && await dateLoc.count() ? await dateLoc.first().innerText() : '';

            emails.push({
                index: i,
                sender,
                subject,
                snippet,
                date,
                isUnread
            });
        }

        return { emails };
    }

    async searchEmail(payload, workerIndex) {
        const { query, limit = 10 } = payload;
        if (!query) throw new Error("Missing 'query' in payload");

        const page = await this.getPage(workerIndex);
        if (!page.url().includes('mail.google.com')) {
            await page.goto(this.selectors.url, { waitUntil: 'domcontentloaded' });
        }

        // Fill search
        const searchInput = page.locator(this.selectors.selectors.searchInput);
        await searchInput.waitFor({ state: 'visible' });
        await searchInput.fill(query);
        await searchInput.press('Enter');

        await page.waitForTimeout(2000); // Wait for search results load

        // Reuse getInbox logic to parse rows on the search result page
        return this.getInbox({ limit }, workerIndex);
    }

    async readEmail(payload, workerIndex) {
        const { index = 0 } = payload;
        const page = await this.getPage(workerIndex);

        const rows = page.locator(this.selectors.selectors.emailRow);
        if (await rows.count() <= index) {
            throw new Error(`Email at index ${index} not found on the current page`);
        }

        const row = rows.nth(index);
        await row.click();

        // Wait for body to appear
        await page.locator(this.selectors.selectors.readEmailBody).first().waitFor({ state: 'visible' });
        await page.waitForTimeout(1000); // let content render

        // Extract content
        const bodyLoc = page.locator(this.selectors.selectors.readEmailBody);
        const bodyText = await bodyLoc.allInnerTexts().then(texts => texts.join('\n\n'));

        // Go back to the list
        const backBtn = page.locator(this.selectors.selectors.backToInboxButton);
        if (await backBtn.isVisible()) {
            await backBtn.click();
            await page.waitForTimeout(1000);
        }

        return { body: bodyText };
    }
}

module.exports = GmailAutomation;
