const ChatAutomationBase = require('../_shared/ChatAutomationBase');

/**
 * Gemini Automation Plugin
 * Extends ChatAutomationBase to intercept feature-specific actions.
 */
class GeminiAutomation extends ChatAutomationBase {
    constructor() {
        super('gemini');
        this.activeFeatures = {};
    }

    getSupportedActions() {
        return [
            'chat',
            'chat_create_image',
            'chat_create_video',
            'chat_create_audio',
            'chat_deep_research'
        ];
    }

    async _execute(action, payload, workerIndex = 0) {
        const featureMap = {
            'chat_create_image': 'createImageMenuItem',
            'chat_deep_research': 'deepResearchMenuItem',
            'chat_create_video': 'createVideoMenuItem',
            'chat_create_audio': 'createAudioMenuItem'
        };

        if (featureMap[action]) {
            this.activeFeatures[workerIndex] = featureMap[action];
            const result = await super._execute(action, payload, workerIndex);
            delete this.activeFeatures[workerIndex];
            return result;
        }

        return super._execute(action, payload, workerIndex);
    }

    async _chat(prompt, filePaths = [], workerIndex = 0) {
        const action = this.currentAction || 'chat';
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex);
        const featureSelectorKey = this.activeFeatures[workerIndex];

        // 1. Feature activation (Deep Research, Audio, etc.)
        if (featureSelectorKey) {
            await this.ensurePage(page, sel.input);
            try {
                console.log(`[gemini] 🔧 ACTIVATING FEATURE: ${featureSelectorKey}...`);
                // Open Tools menu. The actual button is the parent of the mat-icon
                const toolsMenuIcon = page.locator(sel.toolsMenuBtn);
                await toolsMenuIcon.waitFor({ state: 'visible', timeout: 5000 });
                // click the parent button
                await toolsMenuIcon.locator('..').click();
                await page.waitForTimeout(500);

                // Click the specific feature
                const featureLoc = page.locator(sel[featureSelectorKey]).first();
                if (await featureLoc.isVisible()) {
                    // Click the parent button or the element itself
                    const btn = await featureLoc.evaluateHandle(el => el.closest('button'));
                    if (btn) {
                        await btn.asElement().click();
                    } else {
                        await featureLoc.click();
                    }
                    await page.waitForTimeout(1000);

                    // User mentioned: "sometimes when we generate audio or video it may ask to open a new chat"
                    const newChatBtn = page.locator(sel.newChatPromptBtn);
                    if (await newChatBtn.isVisible().catch(() => false)) {
                        console.log(`[gemini] 'Start new chat' prompt detected for feature. Clicking it.`);
                        await newChatBtn.click();
                        await page.waitForTimeout(2000);
                        await this.ensurePage(page, sel.input); // wait for input to be ready again
                    }
                } else {
                    // Close the menu if we couldn't find the feature
                    await page.locator(sel.input).click({ force: true });
                }
                // Re-focus input explicitly
                await page.locator(sel.input).click({ force: true });
            } catch (err) {
                console.warn(`[gemini] Failed to activate feature using selector ${featureSelectorKey}:`, err.message);
            }
        }

        // 2. Robust File Upload & Tracking Flow (User requested transparency)
        let finalFilePaths = filePaths;
        if (filePaths.length > 0) {
            console.log(`[gemini] 📂 TRACKING: Received ${filePaths.length} reference file(s).`);
            filePaths.forEach((fp, i) => console.log(`[gemini]   -> File ${i + 1}: ${fp}`));

            // Only perform special upload logic for 'chat' action
            const isChat = action === 'chat' || !action;
            if (isChat) {
                try {
                    // Ensure page is on Gemini and loaded before interacting with UI
                    await this.ensurePage(page, sel.input);

                    // 1. Explicitly click the PLUS icon (Add 2)
                    if (sel.uploadMenuBtn) {
                        console.log(`[gemini] 👆 UPLOADING: Attempting to click PLUS icon...`);
                        const plusIcon = page.locator(sel.uploadMenuBtn).first();

                        // Use waitFor to be more robust than isVisible
                        await plusIcon.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {
                            console.warn(`[gemini] ⚠️ Plus icon not visible via locator, attempting force click.`);
                        });

                        await plusIcon.click({ force: true });
                        console.log(`[gemini] ✅ PLUS icon clicked.`);
                        await page.waitForTimeout(800);

                        // 2. Explicitly click the 'Upload files' menu item AND intercept the FileChooser
                        if (sel.uploadFileMenuItem) {
                            const uploadItem = page.locator(sel.uploadFileMenuItem).first();
                            await uploadItem.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {
                                console.warn(`[gemini] ⚠️ 'Upload files' menu item not appearing.`);
                            });

                            console.log(`[gemini] 👆 UPLOADING: Clicking 'Upload files' and intercepting native OS dialog...`);

                            try {
                                const [fileChooser] = await Promise.all([
                                    page.waitForEvent('filechooser', { timeout: 10000 }),
                                    uploadItem.click({ force: true })
                                ]);

                                await fileChooser.setFiles(filePaths);
                                console.log(`[gemini] ✅ Files successfully uploaded via Native FileChooser.`);
                            } catch (uploadErr) {
                                console.error(`[gemini] ❌ Native upload failed/timed out:`, uploadErr.message);
                            }

                            await page.waitForTimeout(2000);
                        }
                    }

                    // 3. Clear filePaths so super._chat doesn't try standard upload (which often fails/timeouts in Gemini)
                    finalFilePaths = [];

                    // Return to input for typing
                    await page.locator(sel.input).click({ force: true });
                } catch (err) {
                    console.error(`[gemini] ❌ UPLOAD FAILED:`, err.message);
                }
            }
        }

        return super._chat(prompt, finalFilePaths, workerIndex);
    }

    async _postProcess(data, page, workerIndex) {
        const sel = this.selectors.selectors;
        const activeFeature = this.activeFeatures[workerIndex];
        const isImageGen = activeFeature === 'createImageMenuItem';
        const isVideoGen = activeFeature === 'createVideoMenuItem';

        if (isImageGen) {
            console.log(`[gemini] Image generation detected. Attempting to capture...`);
            try {
                await page.waitForTimeout(2000);

                const elementSelector = 'generated-image img, single-image img, .image-container img, img.image.loaded';
                const btnSelector = sel.downloadImageBtn;

                const localPath = await this._captureImage(elementSelector, btnSelector, page);
                console.log(`[gemini] Image captured successfully at: ${localPath}`);

                if (!data.images) data.images = [];
                if (!data.images.includes(localPath)) data.images.push(localPath);
            } catch (err) {
                console.warn(`[gemini] Robust capture failed for image:`, err.message);
            }
        }

        if (isVideoGen) {
            console.log(`[gemini] 🎬 Video generation detected. Waiting for <generated-video> element...`);
            try {
                // Step 1: Wait for <generated-video> to appear (up to 5 minutes for video generation)
                const VIDEO_TIMEOUT = 300000; // 5 minutes
                const videoElementSelector = 'generated-video';

                console.log(`[gemini] ⏳ Waiting up to 5 minutes for generated-video element...`);
                await page.waitForSelector(videoElementSelector, {
                    state: 'attached',
                    timeout: VIDEO_TIMEOUT,
                });
                console.log(`[gemini] ✅ <generated-video> element found!`);

                // Step 2: Wait for the video inside to be loaded
                await page.waitForTimeout(5000);

                // Step 3: Try clicking the download button INSIDE the generated-video element
                let localPath = null;
                try {
                    // Look for the download button within the generated-video scope
                    const downloadBtn = page.locator('generated-video button[aria-label="Download video"], generated-video mat-icon[data-mat-icon-name="download"]').first();
                    await downloadBtn.waitFor({ state: 'visible', timeout: 10000 });

                    console.log(`[gemini] 🔽 Clicking download button inside <generated-video>...`);
                    // Handle the download via Playwright's download event
                    const [download] = await Promise.all([
                        page.waitForEvent('download', { timeout: 60000 }),
                        downloadBtn.click(),
                    ]);

                    const tempPath = await download.path();
                    const filename = download.suggestedFilename() || `gemini_video_${Date.now()}.mp4`;
                    const finalPath = require('path').join(process.cwd(), 'temp', 'downloads', `${Date.now()}_gemini_${filename}`);

                    require('fs').mkdirSync(require('path').dirname(finalPath), { recursive: true });
                    await download.saveAs(finalPath);

                    localPath = finalPath;
                    console.log(`[gemini] ✅ Video downloaded via button: ${localPath}`);
                } catch (dlErr) {
                    console.warn(`[gemini] ⚠️ Download button click failed:`, dlErr.message);
                }

                // Step 4: Fallback — extract the video src and fetch it directly
                if (!localPath) {
                    console.log(`[gemini] 🔄 Fallback: Extracting video src from DOM...`);
                    try {
                        const videoSrc = await page.evaluate(() => {
                            const vid = document.querySelector('generated-video video');
                            return vid ? vid.src : null;
                        });

                        if (videoSrc) {
                            console.log(`[gemini] 📡 Found video src: ${videoSrc.substring(0, 80)}...`);

                            // Use the page's context to fetch the video (authenticated)
                            const videoBuffer = await page.evaluate(async (src) => {
                                const response = await fetch(src);
                                if (!response.ok) throw new Error(`Fetch failed: ${response.status}`);
                                const blob = await response.blob();
                                const reader = new FileReader();
                                return new Promise((resolve, reject) => {
                                    reader.onloadend = () => resolve(reader.result);
                                    reader.onerror = reject;
                                    reader.readAsDataURL(blob);
                                });
                            }, videoSrc);

                            if (videoBuffer && videoBuffer.startsWith('data:')) {
                                const base64Part = videoBuffer.split(',')[1];
                                const buffer = Buffer.from(base64Part, 'base64');
                                const filename = `gemini_video_${Date.now()}.mp4`;
                                localPath = require('path').join(process.cwd(), 'temp', 'downloads', filename);
                                require('fs').mkdirSync(require('path').dirname(localPath), { recursive: true });
                                require('fs').writeFileSync(localPath, buffer);
                                console.log(`[gemini] ✅ Video fetched via in-page fetch: ${localPath}`);
                            }
                        }
                    } catch (fetchErr) {
                        console.warn(`[gemini] ❌ In-page video fetch also failed:`, fetchErr.message);
                    }
                }

                if (localPath) {
                    if (!data.videos) data.videos = [];
                    if (!data.videos.includes(localPath)) data.videos.push(localPath);
                } else {
                    console.error(`[gemini] ❌ All video capture methods failed.`);
                }
            } catch (err) {
                console.error(`[gemini] ❌ Video generation wait/capture failed:`, err.message);
            }
        }

        return super._postProcess(data, page, workerIndex);
    }
}

module.exports = GeminiAutomation;
