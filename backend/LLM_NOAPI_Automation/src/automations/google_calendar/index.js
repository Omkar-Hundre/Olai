const AutomationBase = require('../../core/AutomationBase');

/**
 * Google Calendar Automation Plugin
 */
class GoogleCalendarAutomation extends AutomationBase {
    constructor() {
        super('google_calendar');
    }

    getSupportedActions() {
        return [
            'create_event',
            'get_schedule',
            'delete_event'
        ];
    }

    async _execute(action, payload, workerIndex = 0) {
        const page = await this.getPage(workerIndex);
        if (!page) throw new Error(`[GoogleCalendar] No page found for worker ${workerIndex}`);

        // Ensure we are at Google Calendar
        if (!page.url().includes('calendar.google.com/calendar')) {
            console.log(`[GoogleCalendar] Navigating to ${this.selectors.url}`);
            await page.goto(this.selectors.url, { waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(2000); // Give it a moment to render
        }

        switch (action) {
            case 'create_event':
                return await this.createEvent(page, payload);
            case 'get_schedule':
                return await this.getSchedule(page, payload);
            case 'delete_event':
                return await this.deleteEvent(page, payload);
            default:
                throw new Error(`[GoogleCalendar] Unsupported action: ${action}`);
        }
    }

    /**
     * Create a new event
     * payload: { title: "Meeting", startDate: "Mar 10, 2026", startTime: "10:00am", endTime: "11:00am", guests: "test@test.com", location: "Zoom", description: "Agenda..." }
     */
    async createEvent(page, payload) {
        console.log(`[GoogleCalendar] Creating event: "${payload.title}"`);

        // Navigate directly to the full-page event editor, bypassing the fragile dropdown menu
        await page.goto('https://calendar.google.com/calendar/u/0/r/eventedit', { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(2000); // Wait for the editor to render

        // Wait for title input
        await page.waitForSelector(this.selectors.selectors.titleInput, { state: 'visible' });

        // Fill Title
        if (payload.title) {
            await page.fill(this.selectors.selectors.titleInput, payload.title);
        }

        // Fill Date/Time if provided
        if (payload.startDate) {
            // Calendar does some weird focus stealing, so click then fill
            await page.click(this.selectors.selectors.startDateInput);
            await page.keyboard.press('Control+A'); // Select all
            await page.keyboard.press('Backspace');
            await page.type(this.selectors.selectors.startDateInput, payload.startDate, { delay: 50 });
            await page.keyboard.press('Enter');
        }

        if (payload.startTime) {
            await page.click(this.selectors.selectors.startTimeInput);
            await page.keyboard.press('Control+A');
            await page.keyboard.press('Backspace');
            await page.type(this.selectors.selectors.startTimeInput, payload.startTime, { delay: 50 });
            await page.keyboard.press('Enter');
        }

        if (payload.endTime) {
            await page.click(this.selectors.selectors.endTimeInput);
            await page.keyboard.press('Control+A');
            await page.keyboard.press('Backspace');
            await page.type(this.selectors.selectors.endTimeInput, payload.endTime, { delay: 50 });
            await page.keyboard.press('Enter');
        }

        // Add Guests
        if (payload.guests) {
            await page.fill(this.selectors.selectors.guestsInput, payload.guests);
            await page.keyboard.press('Enter');
            await page.waitForTimeout(500); // give it time to register the chip
        }

        // Add Location
        if (payload.location) {
            await page.fill(this.selectors.selectors.locationInput, payload.location);
            await page.waitForTimeout(500);
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
        }

        // Fill description
        if (payload.description) {
            await page.click(this.selectors.selectors.descriptionInput);
            await page.type(this.selectors.selectors.descriptionInput, payload.description);
        }

        // Save
        await page.click(this.selectors.selectors.saveBtn);

        // Handle "Send invitations to all guests?" popup if guests were added
        if (payload.guests) {
            console.log(`[GoogleCalendar] Waiting for invitation popup...`);
            try {
                // Wait for the Send button to appear (e.g., up to 3 seconds)
                await page.waitForSelector(this.selectors.selectors.sendInvitationBtn, { state: 'visible', timeout: 3000 });
                console.log(`[GoogleCalendar] Clicking Send invitation button.`);
                await page.click(this.selectors.selectors.sendInvitationBtn);
                await page.waitForTimeout(1000);
            } catch (err) {
                console.log(`[GoogleCalendar] Invitation popup didn't appear or already closed.`);
            }
        } else {
            await page.waitForTimeout(1000); // Wait for standard save to finish
        }

        return { success: true, message: `Event '${payload.title}' created.` };
    }

    /**
     * Get today's schedule
     */
    async getSchedule(page, payload) {
        console.log(`[GoogleCalendar] Fetching schedule...`);
        // We will extract text from all visible event chips 

        await page.waitForTimeout(2000); // Give calendar grid time to render

        const events = await page.$$eval(this.selectors.selectors.eventChip, nodes => {
            return nodes.map(n => n.innerText.replace(/\n/g, ' - '));
        });

        return { success: true, events: events.length ? events : ["No events found in current view."] };
    }

    /**
     * Delete an event by matching its title
     * payload: { textMatch: "Meeting" }
     */
    async deleteEvent(page, payload) {
        if (!payload.textMatch) throw new Error("Must provide 'textMatch' to delete_event");
        console.log(`[GoogleCalendar] Searching to delete event matching: "${payload.textMatch}"`);

        await page.waitForTimeout(2000); // Give calendar grid time to render

        const chips = await page.$$(this.selectors.selectors.eventChip);

        for (const chip of chips) {
            const text = await chip.innerText();
            if (text.includes(payload.textMatch)) {
                // Click it to select
                await chip.click();
                await page.waitForTimeout(500);

                // Press delete key
                await page.keyboard.press('Delete');

                // Handle "Send cancellation emails?" popup if guests were present
                console.log(`[GoogleCalendar] Checking for deletion cancellation popup...`);
                try {
                    // Reuse the same Send button selector as it's the same Material Dialog style
                    await page.waitForSelector(this.selectors.selectors.sendInvitationBtn, { state: 'visible', timeout: 3000 });
                    console.log(`[GoogleCalendar] Clicking Send cancellation button.`);
                    await page.click(this.selectors.selectors.sendInvitationBtn);
                    await page.waitForTimeout(1000);
                } catch (err) {
                    console.log(`[GoogleCalendar] Deletion popup didn't appear or already closed.`);
                }

                await page.waitForTimeout(1000); // wait for deletion animation
                return { success: true, message: `Deleted event matching '${payload.textMatch}'` };
            }
        }

        return { success: false, error: `No event found matching '${payload.textMatch}'` };
    }
}

module.exports = GoogleCalendarAutomation;
