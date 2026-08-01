const ChatAutomationBase = require('../_shared/ChatAutomationBase');

/**
 * ChatGPT Automation Plugin
 * Extends ChatAutomationBase to intercept feature-specific actions.
 */
class ChatGPTAutomation extends ChatAutomationBase {
    constructor() {
        super('chatgpt');
        this.activeFeatures = {};
    }

    getSupportedActions() {
        return [
            'chat',
            'chat_thinking',
            'chat_create_image',
            'chat_deep_research',
            'chat_web_search'
        ];
    }

    async _execute(action, payload, workerIndex = 0) {
        const featureMap = {
            'chat_thinking': 'Thinking',
            'chat_create_image': 'Create image',
            'chat_deep_research': 'Deep research',
            'chat_web_search': 'Web search'
        };

        if (featureMap[action]) {
            this.activeFeatures[workerIndex] = featureMap[action];
            // Delegate back to standard 'chat' flow, but store the feature globally for _chat to pick up
            const result = await super._execute('chat', payload, workerIndex);
            delete this.activeFeatures[workerIndex];
            return result;
        }

        return super._execute(action, payload, workerIndex);
    }

    async _chat(prompt, filePaths = [], workerIndex = 0) {
        const feature = this.activeFeatures[workerIndex];
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex, this.selectors.url);

        // ALWAYS Ensure we are on the page and the input is ready
        await this.ensurePage(page, sel.input);

        if (feature) {
            try {
                // Open Plus menu
                const plusBtn = page.locator(sel.plusMenuBtn);
                await plusBtn.waitFor({ state: 'visible', timeout: 5000 });
                await plusBtn.click();
                await page.waitForTimeout(500);

                // If Web search, we need to click 'More' first
                if (feature === 'Web search') {
                    const moreBtn = page.locator(sel.moreBtn);
                    if (await moreBtn.isVisible()) {
                        await moreBtn.click();
                        await page.waitForTimeout(500);
                    }
                }

                // Click the specific feature radio
                const featureLoc = page.locator(`[role="menuitem"]:has-text("${feature}"), [role="menuitemradio"]:has-text("${feature}")`).first();
                if (await featureLoc.isVisible()) {
                    await featureLoc.click();
                } else {
                    // Fallback to moreBtn if not visible
                    const moreBtn = page.locator(sel.moreBtn);
                    if (await moreBtn.isVisible()) {
                        await moreBtn.click();
                        await page.waitForTimeout(500);
                        await featureLoc.waitFor({ state: 'visible', timeout: 2000 });
                        await featureLoc.click();
                    } else {
                        await page.locator(sel.input).click({ force: true });
                    }
                }

                await page.waitForTimeout(500);

                // Re-focus input explicitly before typing starts
                await page.locator(sel.input).first().click({ force: true });

            } catch (err) {
                console.warn(`[chatgpt] Failed to activate feature "${feature}":`, err.message);
            }
        }

        // Handle reference image upload via PASTE method
        let finalFilePaths = filePaths;
        if (filePaths.length > 0) {
            try {
                console.log(`[chatgpt] Pasting ${filePaths.length} reference images into chat...`);
                await this._pasteFiles(page, sel.input, filePaths);
                console.log(`[chatgpt] Reference images pasted successfully.`);
                finalFilePaths = [];
            } catch (err) {
                console.warn(`[chatgpt] Failed to paste images, falling back to standard upload:`, err.message);
            }
        }

        return super._chat(prompt, finalFilePaths, workerIndex);
    }

    async _postProcess(data, page, workerIndex) {
        const sel = this.selectors.selectors;
        const isImageGen = this.activeFeatures[workerIndex] === 'Create image';

        if (isImageGen) {
            console.log(`[chatgpt] Image generation detected. Attempting to capture image...`);
            try {
                // Ensure the response has stabilized enough
                await page.waitForTimeout(2000);

                // Target ONLY the last assistant response to avoid picking up old images
                const lastTurn = page.locator('article[data-turn="assistant"]').last();

                // Target ChatGPT's generated images (specifically the one with opacity: 1)
                const imgSelector = 'img[alt="Generated image"][style*="opacity: 1"], img[alt="Generated image"]';

                // Capture using the robust helper WITH scope and preferDownload=true
                const localPath = await this._captureImage(imgSelector, sel.downloadImageBtn, page, lastTurn, true);
                console.log(`[chatgpt] Image captured successfully at: ${localPath}`);

                if (!data.images) data.images = [];
                if (!data.images.includes(localPath)) {
                    data.images.push(localPath);
                }
            } catch (err) {
                console.warn(`[chatgpt] Robust capture failed:`, err.message);
            }
        }

        return super._postProcess(data, page, workerIndex);
    }
}

module.exports = ChatGPTAutomation;
