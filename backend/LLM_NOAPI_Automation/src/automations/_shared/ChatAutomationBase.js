/**
 * ChatAutomationBase — Shared execution logic for all chat LLM plugins.
 *
 * ChatGPT, Gemini, and Claude all follow the same flow:
 *   1. Open the model's URL
 *   2. Type the prompt into the input box
 *   3. Click send
 *   4. Poll until the response stabilizes
 *   5. Extract and return the response text + images + JSON
 *
 * Each specific plugin (chatgpt, gemini, claude) extends this class and gets
 * the chat action for free. They only need to define their selectors.json.
 *
 * Subclasses can override _postProcess(data, page) for model-specific transforms.
 */

const AutomationBase = require('../../core/AutomationBase');

class ChatAutomationBase extends AutomationBase {
    getSupportedActions() {
        return ['chat', 'new_chat'];
    }

    async _execute(action, payload, workerIndex = 0) {
        if (!action.startsWith('chat')) {
            return { success: false, error: `[${this.name}] Unsupported action: "${action}". Supported: chat*` };
        }

        const { prompt, filePaths = [] } = payload;
        if (!prompt) return { success: false, error: 'Missing "prompt" in payload.' };

        this.currentAction = action; // Store for _chat to optimize 

        let attempts = 0;
        const MAX_ATTEMPTS = 2;
        let lastError;

        while (attempts < MAX_ATTEMPTS) {
            try {
                this.browserManager.setTabBusy(this.name, workerIndex, action, prompt || 'new_chat');
                
                let data;
                if (action === 'new_chat') {
                    data = await this._newChat(workerIndex);
                } else {
                    data = await this._chat(prompt, filePaths, workerIndex);
                }

                this.browserManager.setTabIdle(this.name, workerIndex);
                return { success: true, data };
            } catch (err) {
                attempts++;
                lastError = err;
                console.error(`[${this.name}] Attempt ${attempts} failed (worker ${workerIndex}):`, err.message);
                this.browserManager.setTabError(this.name, workerIndex, err.message);

                if (attempts < MAX_ATTEMPTS) {
                    console.log(`[${this.name}] Reloading page and retrying…`);
                    const page = await this.getPage(workerIndex);
                    await page.reload();
                    await page.waitForTimeout(5000);
                }
            }
        }

        this.browserManager.setTabError(this.name, workerIndex, lastError.message);
        return { success: false, error: lastError.message };
    }

    async _chat(prompt, filePaths = [], workerIndex = 0) {
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex, this.selectors.url);

        // Ensure we are on the right page
        await this.ensurePage(page, sel.input);

        // Upload files if provided
        if (filePaths.length > 0 && sel.fileInput) {
            console.log(`[${this.name}] Found ${filePaths.length} reference images. Attempting upload...`);
            try {
                // Wait for input to be stable
                await page.waitForSelector(sel.fileInput, { state: 'attached', timeout: 5000 });
                const input = await page.$(sel.fileInput);
                if (input) {
                    await input.setInputFiles(filePaths);
                    console.log(`[${this.name}] Reference images attached.`);
                    // Gemini/ChatGPT often needs a moment to process the upload
                    await page.waitForTimeout(3000);
                }
            } catch (e) {
                console.warn(`[${this.name}] File upload failed (non-fatal):`, e.message);
            }
        }

        // Type the prompt (use evaluate for speed with long prompts)
        await page.click(sel.input);
        await page.evaluate(({ selector, text }) => {
            const el = document.querySelector(selector);
            if (!el) return;
            if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
                el.value = text;
            } else {
                el.innerText = text;
            }
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
        }, { selector: sel.input, text: prompt });

        // Small "wake up" interaction so the UI enables the Send button
        await page.click(sel.input);
        await page.keyboard.press('Space');
        await page.keyboard.press('Backspace');

        await page.waitForTimeout(1000);

        // Click Send
        try {
            await page.waitForSelector(sel.sendButton, { state: 'visible', timeout: 10000 });
        } catch {
            console.warn(`[${this.name}] Send button not found yet, trying to click anyway.`);
        }
        await page.click(sel.sendButton);

        // Wait for response to stabilize (poll every 2s, 3 identical reads = done)
        console.log(`[${this.name}] Waiting for response to stabilize…`);

        // If an image or video is expected, we can be more aggressive (heavy wait is in _postProcess)
        const isImageGen = this.currentAction && this.currentAction.includes('image');
        const isVideoGen = this.currentAction && this.currentAction.includes('video');
        const isMediaGen = isImageGen || isVideoGen;
        await page.waitForTimeout(isMediaGen ? 5000 : 10000); // ChatGPT can take 10-20s to start responding

        const STABLE_THRESHOLD = isVideoGen ? 2 : 3; // Video text stabilizes fast, real wait is in _postProcess
        const CHECK_INTERVAL = 1000;
        const MAX_WAIT = isVideoGen ? 30000 : 120000; // For video, just wait 30s for text — _postProcess handles the rest
        const startTime = Date.now();
        let lastText = '';
        let stableCount = 0;
        let lastImageCount = 0;

        while (stableCount < STABLE_THRESHOLD && (Date.now() - startTime) < MAX_WAIT) {
            await page.waitForTimeout(CHECK_INTERVAL);
            try {
                // Check if generation is definitely FINISHED (stop button vanished)
                if (sel.stopButton) {
                    const isGenerating = await page.locator(sel.stopButton).isVisible().catch(() => false);
                    if (isGenerating) {
                        stableCount = 0; // Reset stability while actively generating
                        console.log(`[${this.name}] Still generating (stop button present).`);
                        await page.waitForTimeout(2000);
                        continue;
                    }
                    if (stableCount > 1) { // If button is gone and we've been stable for at least 2 checks
                        console.log(`[${this.name}] Stop button disappeared. Finishing stabilization early.`);
                        break;
                    }
                }

                const responses = await page.$$(sel.response);
                if (responses.length === 0) continue;

                const lastResponse = responses[responses.length - 1];
                const curText = await lastResponse.innerText().catch(() => '');

                let isStableIteration = false;

                // 1. Check for text stability
                // REQUIREMENT: Must have some text/content before counting as stable
                // ALSO: Reject known interim/progress statuses from ChatGPT (e.g. "Searching the web")
                const interimPatterns = [
                    /^searching/i,
                    /^browsing/i,
                    /^analyzing/i,
                    /^thinking/i,
                    /^reading/i,
                    /^looking/i,
                    /^generating/i,
                    /^processing/i,
                    /^working/i,
                    /^connecting/i,
                    /^fetching/i,
                ];
                const isInterimStatus = curText.length < 80 && interimPatterns.some(p => p.test(curText.trim()));

                if (isInterimStatus) {
                    stableCount = 0;
                    console.log(`[${this.name}] Interim status detected: "${curText.trim().substring(0, 40)}..." — waiting for actual response.`);
                    lastText = curText;
                    await page.waitForTimeout(2000); // Give extra time for the real response
                    continue;
                }

                if (curText.length > 5 && curText === lastText) {
                    isStableIteration = true;
                }

                // 2. Prioritize Image Stability: If images exist and count is stable, we are happy
                if (isImageGen && sel.responseImage) {
                    const imgs = await lastResponse.$$(sel.responseImage).catch(() => []);
                    if (imgs.length > 0) {
                        if (imgs.length === lastImageCount) {
                            console.log(`[${this.name}] Image count stable (${imgs.length}). Increasing stability.`);
                            isStableIteration = true;
                        } else {
                            // If count changed (e.g. from blurred to sharp), reset stability
                            isStableIteration = false;
                        }
                        lastImageCount = imgs.length;
                    }
                }

                if (isStableIteration) {
                    stableCount++;
                } else {
                    stableCount = 0;
                }

                lastText = curText;
                console.log(`[${this.name}] Stabilization: textLength=${curText.length}, images=${lastImageCount}, stableCount=${stableCount}/${STABLE_THRESHOLD}`);

            } catch (err) {
                console.warn(`[${this.name}] Interaction during stabilization (non-fatal):`, err.message);
                stableCount = 0;
            }
        }

        // Extract response
        const result = { text: '', images: [], json: null };
        const responses = await page.$$(sel.response);

        if (responses.length > 0) {
            const last = responses[responses.length - 1];
            const container = await last.evaluateHandle(el =>
                el.closest('article') ||
                el.closest('[data-message-author-role="assistant"]') ||
                el.closest('message-content') ||
                el.closest('structured-content-container') ||
                el.parentElement
            );

            if (container) {
                const blocks = await container.$$(sel.response);
                result.text = blocks.length > 0
                    ? (await Promise.all(blocks.map(b => b.innerText()))).join('\n\n')
                    : await container.innerText();
            } else {
                result.text = await last.innerText();
            }

            // Clean prefix noise
            result.text = result.text.replace(/^(ChatGPT|Gemini|Claude)\s+said:\n/i, '').trim();

            // Extract embedded JSON code block
            const jsonMatch = result.text.match(/```json\n([\s\S]*?)\n```/);
            if (jsonMatch) {
                try { result.json = JSON.parse(jsonMatch[1]); } catch { }
            }

            // specialized capture (like gemini's)
            await this._postProcess(result, page, workerIndex);

            // Extract response images (basic fallback)
            if (sel.responseImage) {
                const imgs = await (container || last).$$(sel.responseImage);
                for (const img of imgs) {
                    const src = await img.getAttribute('src');
                    if (src && !result.images.includes(src)) result.images.push(src);
                }
            }
        }

        return result;
    }

    /**
     * Start a fresh chat. Subclasses should override this.
     * @param {number} workerIndex 
     */
    async _newChat(workerIndex = 0) {
        const page = await this.getPage(workerIndex, this.selectors.url);
        await page.reload();
        await page.waitForTimeout(5000);
        return { text: 'New chat started.' };
    }

    /**
     * Optional override for model-specific post-processing.
     * @param {{ text: string, images: string[], json: any }} data
     * @param {import('playwright').Page} page
     * @param {number} workerIndex
     */
    async _postProcess(data, page, workerIndex) {
        return data;
    }

    /**
     * Helper to trigger a download and wait for it to complete.
     * @param {string} selector Button or link selector to click
     * @param {import('playwright').Page} page
     * @returns {Promise<string>} Path to the downloaded file
     */
    async _waitForDownload(selectorOrLocator, page) {
        const [download] = await Promise.all([
            page.waitForEvent('download', { timeout: 30000 }),
            (typeof selectorOrLocator === 'string')
                ? page.click(selectorOrLocator)
                : selectorOrLocator.click()
        ]);

        const tempPath = await download.path();
        const filename = download.suggestedFilename();
        const finalPath = require('path').join(process.cwd(), 'temp', 'downloads', `${Date.now()}_${this.name}_${filename}`);

        require('fs').mkdirSync(require('path').dirname(finalPath), { recursive: true });
        await download.saveAs(finalPath);

        return finalPath;
    }

    /**
     * Highly robust image capture.
     * Tries fetching via browser context (base64) first to bypass host-system managers like IDM.
     * Falls back to _waitForDownload if fetch fails.
     *
     * @param {string} imgSelector Selector for the <img> tag
     * @param {string} downloadBtnSelector Selector for the download button
     * @param {import('playwright').Page} page
     * @param {import('playwright').Locator} [scope] Optional locator to restrict search (e.g. the last assistant turn)
     * @param {boolean} [preferDownload=false] If true, try the download button BEFORE the in-page fetch
     * @returns {Promise<string>} Local file path
     */
    async _captureImage(imgSelector, downloadBtnSelector, page, scope = null, preferDownload = false) {
        console.log(`[${this.name}] Starting robust image capture (scoped=${!!scope}, preferDownload=${preferDownload})...`);

        const root = scope || page;

        // --- OPTION A: Download Button First ---
        if (preferDownload && downloadBtnSelector) {
            console.log(`[${this.name}] Prioritizing download button...`);
            try {
                // SPECIAL: ChatGPT download button is only revealed on HOVER
                if (this.name === 'chatgpt') {
                    const imgLoc = root.locator(imgSelector).first();
                    if (await imgLoc.isVisible()) {
                        await imgLoc.hover();
                        await page.waitForTimeout(500);
                    }
                }

                const btn = root.locator(downloadBtnSelector).first();
                if (await btn.isVisible({ timeout: 5000 })) {
                    return await this._waitForDownload(btn, page);
                }
            } catch (e) {
                console.warn(`[${this.name}] Preferred download failed, falling back to fetch:`, e.message);
            }
        }

        // --- OPTION B: In-browser fetch (Base64) ---
        try {
            const base64Data = await root.evaluate(async (el, sel) => {
                const doc = el.ownerDocument || document;
                const img = el.querySelector(sel) ||
                    Array.from(el.querySelectorAll('img')).find(i => i.src?.includes('googleusercontent.com') || i.alt?.includes('Generated image') || i.alt?.includes('AI generated'));

                if (!img || !img.src) throw new Error('Image not found or missing src in scope');

                const response = await fetch(img.src);
                const blob = await response.blob();
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
            }, imgSelector);

            if (base64Data && base64Data.startsWith('data:image')) {
                console.log(`[${this.name}] Captured image via in-page fetch (Base64).`);
                const buffer = Buffer.from(base64Data.split(',')[1], 'base64');
                const filename = `${this.name}_capture_${Date.now()}.png`;
                const finalPath = require('path').join(process.cwd(), 'temp', 'downloads', filename);
                require('fs').mkdirSync(require('path').dirname(finalPath), { recursive: true });
                require('fs').writeFileSync(finalPath, buffer);
                return finalPath;
            }
        } catch (err) {
            console.warn(`[${this.name}] In-page fetch failed:`, err.message);
        }

        // --- OPTION C: Last Resort Download Button ---
        if (!preferDownload && downloadBtnSelector) {
            console.log(`[${this.name}] Final fallback to download button...`);

            if (this.name === 'chatgpt') {
                try {
                    const imgLoc = root.locator(imgSelector).first();
                    if (await imgLoc.isVisible()) {
                        await imgLoc.hover();
                        await page.waitForTimeout(500);
                    }
                } catch (e) { }
            }

            try {
                const btn = root.locator(downloadBtnSelector).first();
                return await this._waitForDownload(btn, page);
            } catch (e) {
                return await this._waitForDownload(downloadBtnSelector, page);
            }
        }

        throw new Error('Image capture failed — neither fetch nor download button worked.');
    }

    /**
     * Simulates a "Paste" event containing files (Ctrl+V style).
     * This is often more reliable than menu-based uploads for web LLMs.
     * 
     * @param {import('playwright').Page} page 
     * @param {string} selector The input/contenteditable to focus 
     * @param {string[]} filePaths Paths to local files
     */
    async _pasteFiles(page, selector, filePaths) {
        console.log(`[${this.name}] Simulating paste for ${filePaths.length} files...`);
        const fs = require('fs');
        const path = require('path');

        // Prepare file data in Node
        const files = filePaths.map(fp => {
            const buffer = fs.readFileSync(fp);
            const ext = path.extname(fp).toLowerCase();
            let mime = 'image/png';
            if (ext === '.jpg' || ext === '.jpeg') mime = 'image/jpeg';
            else if (ext === '.webp') mime = 'image/webp';
            else if (ext === '.gif') mime = 'image/gif';

            return {
                name: path.basename(fp),
                mime: mime,
                base64: buffer.toString('base64')
            };
        });

        // Ensure focus and a valid selection for contenteditable
        await page.focus(selector);
        await page.click(selector);

        await page.evaluate(async ({ selector, files }) => {
            const target = document.querySelector(selector);
            if (!target) return;

            // Force focus
            target.focus();

            // Create DataTransfer object
            const dt = new DataTransfer();

            for (const f of files) {
                try {
                    // Convert base64 to Blob
                    const res = await fetch(`data:${f.mime};base64,${f.base64}`);
                    const blob = await res.blob();
                    const file = new File([blob], f.name, { type: f.mime });
                    dt.items.add(file);
                } catch (e) {
                    console.error('[Paste] Failed to create File object:', e);
                }
            }

            // Create and dispatch paste event
            // Some sites like Gemini might listen on 'document' or 'window' but check the target
            const pasteEvent = new ClipboardEvent('paste', {
                clipboardData: dt,
                bubbles: true,
                cancelable: true,
                composed: true
            });

            const success = target.dispatchEvent(pasteEvent);
            console.log(`[Paste] Dispatched paste event (success=${success}) with ${files.length} files to ${selector}`);

            // Fallback: If it's a contenteditable, try to insert manually if possible? 
            // Most LLMs prefer the event.
        }, { selector, files });

        // Give UI time to process the "paste"
        await page.waitForTimeout(3000);
    }
}

module.exports = ChatAutomationBase;
