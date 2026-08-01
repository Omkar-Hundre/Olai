/**
 * WhatsApp Automation Plugin
 *
 * Phase 1 actions:
 *   send_message   — Send a text message to a contact
 *   send_file      — Send image/video/document to a contact
 *   send_audio     — Record & send an audio note (hold mic)
 *   get_chats      — List visible chats (name, last message, unread count)
 *   get_messages   — Read messages from the currently open chat
 *   search_contact — Search for a contact or chat by name
 *   mark_read      — Open a chat (which marks it as read)
 *   reply_message  — Reply to the last message with a specific text
 *   get_unread     — List chats that have unread messages
 *   bulk_send      — Send the same message to multiple contacts
 *
 * Privacy: API calls use contact NAMES (display names visible in WhatsApp),
 * never raw phone numbers. The automation searches WhatsApp's own UI to
 * locate contacts, so no VCF import is required for basic usage.
 */
const AutomationBase = require('../../core/AutomationBase');
const fs = require('fs');
const path = require('path');

class WhatsAppAutomation extends AutomationBase {
    constructor() {
        super('whatsapp');
    }

    getSupportedActions() {
        return [
            'send_message', 'send_file', 'send_audio',
            'get_chats', 'get_messages', 'search_contact',
            'mark_read', 'reply_message', 'get_unread', 'bulk_send',
            'get_contacts', 'sync_contacts'
        ];
    }

    async _execute(action, payload, workerIndex = 0) {
        const sel = this.selectors.selectors;

        try {
            this.browserManager.setTabBusy(this.name, workerIndex, action);

            let result;
            switch (action) {
                case 'send_message': result = await this._sendMessage(sel, payload, workerIndex); break;
                case 'send_file': result = await this._sendFile(sel, payload, workerIndex); break;
                case 'send_audio': result = await this._sendAudio(sel, payload, workerIndex); break;
                case 'get_chats': result = await this._getChats(sel, workerIndex); break;
                case 'get_messages': result = await this._getMessages(sel, payload, workerIndex); break;
                case 'search_contact': result = await this._searchContact(sel, payload, workerIndex); break;
                case 'mark_read': result = await this._markRead(sel, payload, workerIndex); break;
                case 'reply_message': result = await this._replyMessage(sel, payload, workerIndex); break;
                case 'get_unread': result = await this._getUnread(sel, workerIndex); break;
                case 'bulk_send': result = await this._bulkSend(sel, payload, workerIndex); break;
                case 'get_contacts': result = await this._getContacts(sel, workerIndex); break;
                case 'sync_contacts': result = await this._syncContacts(sel, workerIndex); break;
                default:
                    result = { success: false, error: `Unknown action: "${action}". Supported: ${this.getSupportedActions().join(', ')}` };
            }

            this.browserManager.setTabIdle(this.name, workerIndex);
            return result;
        } catch (err) {
            this.browserManager.setTabError(this.name, workerIndex, err.message);
            return { success: false, error: err.message };
        }
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    /**
     * Navigate a contact by searching for them and clicking the chat row.
     * Returns the Playwright page after the chat is open.
     */
    async _openChat(sel, contactName, workerIndex) {
        const page = await this.getPage(workerIndex);
        const contactStr = String(contactName || '').trim();
        const cleanedNumber = contactStr.replace(/[^0-9+]/g, '');
        const isPhoneNumber = /^\+?[0-9]{10,15}$/.test(cleanedNumber);

        // ─── 1. Check if chat is ALREADY open ───
        try {
            // Check the main chat header title
            const chatHeaderSelector = sel.chatHeaderTitle || 'header span[title]';
            const chatHeader = await page.$(chatHeaderSelector);
            
            if (chatHeader) {
                const currentTitle = await chatHeader.getAttribute('title') || await chatHeader.innerText();
                const cleanTitle = currentTitle.replace(/[^0-9]/g, '');
                const cleanContact = contactStr.replace(/[^0-9]/g, '');
                
                // Match if title precisely contains contact name/number or if digits match
                if (currentTitle.toLowerCase().includes(contactStr.toLowerCase()) || 
                    (cleanContact.length > 5 && (cleanTitle.includes(cleanContact) || cleanContact.includes(cleanTitle)))) {
                    console.log(`[WhatsApp] Chat "${contactStr}" already open (Title: "${currentTitle}"). Skipping navigation.`);
                    return page;
                }
            }
        } catch (e) {
            console.warn(`[WhatsApp] Failed to check current chat header: ${e.message}`);
        }

        // Only ensure page if we aren't already on WhatsApp
        const currentUrl = page.url();
        if (!currentUrl.includes('web.whatsapp.com')) {
            await this.ensurePage(page, sel.searchBox);
        }
        
        console.log(`[WhatsApp] Opening chat for: "${contactStr}" (worker ${workerIndex})`);

        if (isPhoneNumber) {
            // ─── 2. Optimized Search-based Navigation (no reload) ──────────
            console.log(`[WhatsApp] Attempting search-based navigation for number: ${cleanedNumber}`);
            
            try {
                const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
                if (searchBox) {
                    await searchBox.click();
                    await page.keyboard.press('Control+A');
                    await page.keyboard.press('Backspace');
                    // Wait for results with a specific locator instead of fixed timeout
                    const escaped = cleanedNumber.replace('+', '\\+');
                    // Look for any span whose title CONTAINS the digits of the number (handling spaces/formatting)
                    const digitsRef = cleanedNumber.replace(/[^0-9]/g, '');
                    const resultSelector = `span[title*="${digitsRef}"], div[role="button"] span:has-text("Chat with")`;
                    
                    console.log(`[WhatsApp] Typing number: ${cleanedNumber}. Waiting for results matching digits: ${digitsRef}`);

                    try {
                        await page.waitForSelector(resultSelector, { timeout: 3000 });
                    } catch (e) {
                        console.log(`[WhatsApp] Specific result not found in 3s, checking all rows.`);
                    }

                    // Improved matching: find first row that contains the digits in title or aria-label
                    const allRows = await page.$$(sel.chatListRow);
                    let foundRow = null;
                    for (const row of allRows) {
                        const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
                        if (titleEl) {
                            const title = await titleEl.getAttribute('title') || await titleEl.innerText();
                            if (title && title.replace(/[^0-9]/g, '').includes(digitsRef)) {
                                foundRow = row;
                                break;
                            }
                        }
                    }

                    const chatWithRow = await page.$(`div[role="button"] span:has-text("Chat with")`);
                    
                    if (foundRow) {
                        console.log(`[WhatsApp] Found matching contact row via digit search.`);
                        await foundRow.click();
                        await page.waitForSelector(sel.chatInput || sel.chatInputAlt, { state: 'visible', timeout: 5000 });
                        return page;
                    } else if (chatWithRow) {
                        console.log(`[WhatsApp] Found "Chat with..." row as fallback.`);
                        await chatWithRow.click();
                        await page.waitForSelector(sel.chatInput || sel.chatInputAlt, { state: 'visible', timeout: 5000 });
                        return page;
                    }
                }
            } catch (e) {
                console.warn(`[WhatsApp] Search-based navigation failed: ${e.message}`);
            }

            // ─── 3. Direct URL Fallback (causes reload, use sparingly) ───
            const phoneNumber = cleanedNumber.startsWith('+') ? cleanedNumber.substring(1) : cleanedNumber;
            
            // Check if we are ALREADY on a send?phone= URL for this number to avoid redundant reloads
            if (!page.url().includes(`phone=${phoneNumber}`)) {
                console.log(`[WhatsApp] Falling back to direct URL (reload): https://web.whatsapp.com/send?phone=${phoneNumber}`);
                try {
                    await page.goto(`https://web.whatsapp.com/send?phone=${phoneNumber}`, { 
                        waitUntil: 'domcontentloaded',
                        timeout: 30000 
                    });
                } catch (err) {
                    console.error(`[WhatsApp] Direct URL navigation failed: ${err.message}`);
                }
            }
            
            try {
                await page.waitForSelector(sel.chatInput || sel.chatInputAlt, { state: 'visible', timeout: 15000 });
                console.log(`[WhatsApp] Successfully opened chat via direct URL.`);
                return page;
            } catch (err) {
                console.error(`[WhatsApp] Final chat input wait failed: ${err.message}`);
            }
        }

        // ─── Contact Name Search (Standard Logic) ────────────────────────
        console.log(`[WhatsApp] Standard contact search for: "${contactStr}"`);
        const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
        if (!searchBox) throw new Error('WhatsApp search box not found.');

        await searchBox.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.keyboard.type(contactStr, { delay: 40 });
        await page.waitForTimeout(1500);

        const rows = await page.$$(sel.chatListRow);
        let found = false;

        for (const row of rows) {
            const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
            if (!titleEl) continue;
            const title = await titleEl.getAttribute('title') || await titleEl.innerText();
            if (title && title.toLowerCase().includes(contactStr.toLowerCase())) {
                await row.click();
                found = true;
                break;
            }
        }

        if (!found && rows.length > 0) {
            await rows[0].click();
            found = true;
        }

        if (!found) throw new Error(`Contact "${contactStr}" not found.`);

        if (!found) throw new Error(`Contact "${contactStr}" not found.`);

        return page;
    }


    /**
     * Type a message into the chat input and press send.
     */
    async _typeAndSend(sel, page, text) {
        const inputBox = await page.$(sel.chatInput) || await page.$(sel.chatInputAlt);
        if (!inputBox) throw new Error('Chat input box not found. Is a chat open?');

        await inputBox.click();

        // Use keyboard.type() for reliable text entry including emojis
        await page.keyboard.type(text, { delay: 10 });
        await page.waitForTimeout(500);

        // Click the send button (it should appear after typing)
        try {
            await page.waitForSelector(sel.sendButton, { state: 'visible', timeout: 5000 });
            await page.click(sel.sendButton);
        } catch {
            // Fallback: press Enter
            await page.keyboard.press('Enter');
        }

        await page.waitForTimeout(1000);
    }

    // ─── Actions ──────────────────────────────────────────────────────────────

    /**
     * send_message — Send a text message to a contact.
     * Payload: { to: "Contact Name", text: "Hello!" }
     */
    async _sendMessage(sel, { to, text }, workerIndex) {
        if (!to || !text) return { success: false, error: 'Missing "to" or "text" in payload.' };

        const page = await this._openChat(sel, to, workerIndex);
        await this._typeAndSend(sel, page, text);

        // Capture the ID of the message we just sent to prevent trigger loops
        await page.waitForTimeout(500);
        const bubbles = await page.$$(sel.messageBubble);
        const msgId = bubbles.length > 0 ? await bubbles[bubbles.length - 1].getAttribute('data-id') : null;

        return { success: true, data: { sent: true, to, text, msgId } };
    }

    /**
     * send_file — Send a file (image, video, document) to a contact.
     * Payload: { to: "Contact Name", filePath: "/absolute/path/to/file", caption?: "Optional caption" }
     */
    async _sendFile(sel, { to, filePath, caption }, workerIndex) {
        if (!to || !filePath) return { success: false, error: 'Missing "to" or "filePath" in payload.' };

        const page = await this._openChat(sel, to, workerIndex);

        // Click the attach button (plus icon)
        const attachBtn = await page.$(sel.attachButton);
        if (!attachBtn) throw new Error('Attach button not found.');
        const attachParent = await attachBtn.evaluateHandle(el => el.closest('button') || el.closest('div[role="button"]') || el.parentElement.parentElement);
        await attachParent.click();
        await page.waitForTimeout(800);

        // Click the Document menu item to trigger the file input
        const docItem = await page.$(sel.documentMenuItem);
        if (docItem) {
            // Set up a file chooser handler BEFORE clicking
            const [fileChooser] = await Promise.all([
                page.waitForEvent('filechooser', { timeout: 10000 }),
                docItem.click(),
            ]);
            await fileChooser.setFiles(filePath);
        } else {
            // Fallback: try to find a raw file input
            const fileInput = await page.$(sel.fileInput);
            if (!fileInput) throw new Error('File input not found. Could not attach file.');
            await fileInput.setInputFiles(filePath);
        }

        await page.waitForTimeout(2000); // Wait for the file to upload and preview

        // Add caption if provided
        if (caption) {
            // The caption input appears in the file preview dialog
            const captionInput = await page.$('div[aria-placeholder="Add a caption"][contenteditable="true"]')
                || await page.$('div[data-tab][contenteditable="true"]:not([data-tab="10"]):not([data-tab="3"])');
            if (captionInput) {
                await captionInput.click();
                await page.keyboard.type(caption, { delay: 10 });
                await page.waitForTimeout(300);
            }
        }

        // Click the send button in the preview dialog
        const sendInPreview = await page.$('span[data-icon="wds-ic-send-filled"]')
            || await page.$('span[data-icon="send"]');
        if (sendInPreview) {
            const sendBtn = await sendInPreview.evaluateHandle(el => el.closest('button') || el.closest('div[role="button"]'));
            await sendBtn.click();
        } else {
            await page.keyboard.press('Enter');
        }

        await page.waitForTimeout(2000);
        // Capture the sent file message ID
        const bubbles = await page.$$(sel.messageBubble);
        const msgId = bubbles.length > 0 ? await bubbles[bubbles.length - 1].getAttribute('data-id') : null;

        return { success: true, data: { sent: true, to, filePath, caption: caption || null, msgId } };
    }

    /**
     * send_audio — Record and send an audio note.
     * Payload: { to: "Contact Name", durationMs: 3000 }
     * Note: Records for `durationMs` milliseconds (default 3s, max 60s).
     */
    async _sendAudio(sel, { to, durationMs = 3000 }, workerIndex) {
        if (!to) return { success: false, error: 'Missing "to" in payload.' };
        durationMs = Math.min(Math.max(durationMs, 1000), 60000); // Clamp 1s-60s

        const page = await this._openChat(sel, to, workerIndex);

        // Find the mic button
        const micIcon = await page.$(sel.audioButton);
        if (!micIcon) throw new Error('Mic button not found.');
        const micBtn = await micIcon.evaluateHandle(el =>
            el.closest('button') || el.closest('div[role="button"]') || el.parentElement.parentElement.parentElement
        );

        // Press and hold the mic button
        const box = await micBtn.boundingBox();
        if (!box) throw new Error('Cannot determine mic button position.');

        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(durationMs); // Hold for recording duration
        await page.mouse.up();

        await page.waitForTimeout(2000);

        // After releasing, WhatsApp may auto-send or show a preview.
        // Try clicking send if there's a send button visible
        try {
            const sendBtn = await page.$(sel.sendButton);
            if (sendBtn) await sendBtn.click();
        } catch { /* Audio may have been auto-sent */ }

        // Capture the sent audio message ID
        await page.waitForTimeout(500);
        const bubbles = await page.$$(sel.messageBubble);
        const msgId = bubbles.length > 0 ? await bubbles[bubbles.length - 1].getAttribute('data-id') : null;

        return { success: true, data: { sent: true, to, durationMs, msgId } };
    }

    /**
     * get_chats — List visible chats from the sidebar.
     * Payload: { limit?: 20 }
     */
    async _getChats(sel, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, sel.searchBox);

        // Clear search to show all chats
        const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
        if (searchBox) {
            await searchBox.click();
            await page.keyboard.press('Escape');
            await page.waitForTimeout(500);
        }

        const rows = await page.$$(sel.chatListRow);
        const chats = [];

        for (const row of rows) {
            try {
                const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
                const title = titleEl ? await titleEl.getAttribute('title') || await titleEl.innerText() : null;
                if (!title) continue;

                // Try to get last message preview
                let lastMessage = '';
                const msgPreview = await row.$(sel.chatListMessage);
                if (msgPreview) {
                    lastMessage = await msgPreview.innerText().catch(() => '');
                }

                // Try to get timestamp
                let time = '';
                const timeEl = await row.$(sel.chatListTime);
                if (timeEl) {
                    time = await timeEl.innerText().catch(() => '');
                }

                chats.push({ name: title, lastMessage, time });
            } catch { /* Skip broken rows */ }
        }

        return { success: true, data: { chats, count: chats.length } };
    }

    /**
     * get_messages — Read messages from a specific chat.
     * Payload: { contact: "Contact Name", limit?: 20 }
     */
    async _getMessages(sel, { contact, limit = 20 }, workerIndex) {
        console.log(`[WhatsApp] _getMessages for "${contact}" (limit=${limit})`);
        const page = await this._openChat(sel, contact, workerIndex);
        
        // ─── SYNC: Scroll to bottom to ensure newest messages are loaded ───
        try {
            await page.evaluate(() => {
                const scrollable = document.querySelector('div[data-tab="1"], #main div._ak9z, .copyable-area [role="region"]');
                if (scrollable) {
                    scrollable.scrollTop = scrollable.scrollHeight;
                } else {
                    window.scrollTo(0, document.body.scrollHeight);
                }
            });
            await page.waitForTimeout(800);
        } catch (e) {
            console.warn(`[WhatsApp] Scroll sync failed: ${e.message}`);
        }

        const messages = [];
        const bubbles = await page.$$(sel.messageBubble);
        if (bubbles.length > 0) {
            const lastBubble = bubbles[bubbles.length - 1];
            const latestId = await lastBubble.getAttribute('data-id');
            console.log(`[WhatsApp] Found ${bubbles.length} bubbles. Latest ID: ${latestId}`);
        }

        // Ensure custom downloads directory exists
        const mediaDir = path.join(__dirname, '..', '..', '..', 'whatsapp_media');
        if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });

        // Scan from latest backwards (for efficiency in polling)
        const start = Math.max(0, bubbles.length - limit);

        for (let i = bubbles.length - 1; i >= start; i--) {
            try {
                const bubble = bubbles[i];
                // Try to find the data-id on the bubble or its immediate parent (some versions shift it)
                const dataId = await bubble.getAttribute('data-id') || 
                               await bubble.evaluate(el => el.parentElement?.getAttribute('data-id'));
                
                if (!dataId) {
                    console.log(`[WhatsApp] Bubble ${i} missing data-id, skipping.`);
                    continue;
                }

                // IMPROVED: Check for message direction using multiple possible classes
                const isIncoming = await bubble.evaluate(el => 
                    el.querySelector('.message-in') !== null || 
                    el.classList.contains('message-in') ||
                    el.closest('.message-in') !== null
                );
                
                const textEl = await bubble.$(sel.messageText);
                let text = textEl ? await textEl.innerText().catch(() => '') : '';

                // Fallback: If no text found via specific selector, try a broader grab
                if (!text) {
                    text = await bubble.evaluate(el => {
                        const copyableText = el.querySelector('span.selectable-text, ._ao3e, .copyable-text');
                        if (copyableText) return copyableText.innerText;
                        // Avoid grabbing the timestamp/meta div if possible
                        const content = el.querySelector('.copyable-text [data-testid="selectable-text"], .message-text, ._ak8j');
                        if (content) return content.innerText;
                        return '';
                    }).catch(() => '');
                }

                // Extract timestamp
                let timestamp = '';
                const metaEl = await bubble.$(sel.messageTimestamp);
                if (metaEl) {
                    const prePlain = await metaEl.getAttribute('data-pre-plain-text');
                    if (prePlain) {
                        const match = prePlain.match(/\[(.+?)\]/);
                        if (match) timestamp = match[1];
                    }
                }

                // Check delivery status
                let status = null;
                if (!isIncoming) {
                    if (await bubble.$(sel.tickRead)) status = 'read';
                    else if (await bubble.$(sel.tickDelivered)) status = 'delivered';
                    else if (await bubble.$(sel.tickSent)) status = 'sent';
                    else status = 'pending';
                }

                // ─── Media & Attachments Extraction ───
                let attachedMedia = null;
                let fetchError = null;

                // 1. Check for Blob (Image, Video, Audio) or Base64
                const mediaBlobEls = await bubble.$$(sel.mediaBlob);
                if (mediaBlobEls.length > 0) {
                    // Try to find a blob first (high res), otherwise fallback to base64 thumbnail
                    let targetUrl = null;
                    for (const el of mediaBlobEls) {
                        const src = await el.getAttribute('src');
                        if (src && src.startsWith('blob:')) {
                            targetUrl = src;
                            break;
                        } else if (src && src.startsWith('data:') && !targetUrl) {
                            targetUrl = src;
                        }
                    }

                    if (targetUrl) {
                        let base64Str = null;

                        if (targetUrl.startsWith('data:')) {
                            base64Str = targetUrl;
                        } else {
                            base64Str = await page.evaluate(async (url) => {
                                try {
                                    const resp = await fetch(url);
                                    const blob = await resp.blob();
                                    return await new Promise((resolve) => {
                                        const reader = new FileReader();
                                        reader.onloadend = () => resolve(reader.result);
                                        reader.readAsDataURL(blob);
                                    });
                                } catch (e) { return "ERROR: " + e.toString(); }
                            }, targetUrl);
                        }

                        if (base64Str && base64Str.startsWith('data:')) {
                            const matches = base64Str.match(/^data:(.+);base64,(.*)$/);
                            if (matches) {
                                const mimeType = matches[1];
                                const ext = mimeType.split('/')[1] ? mimeType.split('/')[1].split(';')[0] : 'bin';
                                // Use dataId to ensure consistent path for the same message
                                const safeId = dataId.replace(/[^a-zA-Z0-9]/g, '_');
                                const filename = `media_${safeId}.${ext}`;
                                const filepath = path.join(mediaDir, filename);
                                
                                if (!fs.existsSync(filepath)) {
                                    fs.writeFileSync(filepath, Buffer.from(matches[2], 'base64'));
                                }
                                attachedMedia = filepath;
                            }
                        } else if (base64Str && base64Str.startsWith('ERROR:')) {
                            fetchError = base64Str;
                        }
                    }
                }

                // 2. Check for PTT Voice Message (Play or Pause button)
                if (!attachedMedia && !fetchError) {
                    // Check for Play OR Pause button — Pause means audio was already triggered
                    const playBtn = await bubble.$(sel.pttPlayButton);
                    const pauseBtn = await bubble.$('button[aria-label="Pause voice message"]');
                    const pttBtn = playBtn || pauseBtn;

                    if (pttBtn) {
                        try {
                            console.log(`[WhatsApp PTT] Found PTT button (${playBtn ? 'Play' : 'Pause'} state)`);

                            // If it's the Play button, click it to load the audio blob
                            if (playBtn) {
                                await playBtn.click();
                                console.log('[WhatsApp PTT] Clicked Play, waiting for audio element...');
                            } else {
                                console.log('[WhatsApp PTT] Audio already playing/loaded, searching for audio element...');
                            }

                            // Wait for the audio element to appear (give WhatsApp time to render it)
                            let audioEl = null;
                            try {
                                audioEl = await page.waitForSelector('audio[src^="blob:"]', { timeout: 3000 });
                                console.log('[WhatsApp PTT] Found audio element via waitForSelector on page');
                            } catch {
                                // Fallback: try querySelectorAll approach
                                audioEl = await bubble.$('audio[src^="blob:"]');
                                if (!audioEl) audioEl = await page.$('audio[src^="blob:"]');
                                if (audioEl) console.log('[WhatsApp PTT] Found audio element via fallback query');
                            }

                            if (audioEl) {
                                const targetUrl = await audioEl.getAttribute('src');
                                console.log(`[WhatsApp PTT] Audio blob URL: ${targetUrl ? targetUrl.substring(0, 50) + '...' : 'null'}`);
                                if (targetUrl) {
                                    const base64Str = await page.evaluate(async (url) => {
                                        try {
                                            const resp = await fetch(url);
                                            const blob = await resp.blob();
                                            return await new Promise((resolve) => {
                                                const reader = new FileReader();
                                                reader.onloadend = () => resolve(reader.result);
                                                reader.readAsDataURL(blob);
                                            });
                                        } catch (e) { return "ERROR: " + e.toString(); }
                                    }, targetUrl);

                                    if (base64Str && base64Str.startsWith('data:')) {
                                        const matches = base64Str.match(/^data:(.+);base64,(.*)$/);
                                        if (matches) {
                                            const safeId = dataId.replace(/[^a-zA-Z0-9]/g, '_');
                                            const filename = `ptt_${safeId}.ogg`;
                                            const filepath = path.join(mediaDir, filename);
                                            
                                            if (!fs.existsSync(filepath)) {
                                                fs.writeFileSync(filepath, Buffer.from(matches[2], 'base64'));
                                            }
                                            attachedMedia = filepath;
                                            console.log(`[WhatsApp PTT] Handled audio for: ${safeId}`);
                                        }
                                    } else if (base64Str && base64Str.startsWith('ERROR:')) {
                                        fetchError = base64Str;
                                        console.error(`[WhatsApp PTT] Fetch error: ${base64Str}`);
                                    }
                                }
                            } else {
                                console.warn('[WhatsApp PTT] Could not find <audio> element anywhere on the page');
                                fetchError = "PTT audio element not found after click";
                            }
                            
                            // Always try to pause to clean up state for next extraction
                            try {
                                const stopBtn = await bubble.$('button[aria-label="Pause voice message"]') || await page.$('button[aria-label="Pause voice message"]');
                                if (stopBtn) await stopBtn.click();
                            } catch { /* ignore pause failures */ }
                            
                        } catch (e) {
                            fetchError = "Failed to extract PTT: " + e.message;
                            console.error(`[WhatsApp PTT] Error: ${e.message}`);
                        }
                    }
                }

                // 3. Check for Document Download Button
                if (!attachedMedia && !fetchError) {
                    const downloadBtn = await bubble.$(sel.mediaDownload);
                    if (downloadBtn) {
                        const titleAttr = await downloadBtn.getAttribute('title') || '';
                        const filenameMatch = titleAttr.match(/Download "([^"]+)"/);
                        const originalName = filenameMatch ? filenameMatch[1].replace(/[\/\?<>\\:\*\|":]/g, "_") : `doc_${Date.now()}.bin`;

                        try {
                            const [download] = await Promise.all([
                                page.waitForEvent('download', { timeout: 8000 }),
                                downloadBtn.click()
                            ]);
                            const safeId = dataId.replace(/[^a-zA-Z0-9]/g, '_');
                            const filename = `${safeId}_${originalName}`;
                            const filepath = path.join(mediaDir, filename);
                            
                            if (!fs.existsSync(filepath)) {
                                await download.saveAs(filepath);
                            }
                            attachedMedia = filepath;
                        } catch (e) {
                            attachedMedia = `[Requires Manual Download: ${originalName}]`;
                        }
                    }
                }

                if (text || attachedMedia || fetchError) {
                    messages.push({
                        id: dataId,
                        direction: isIncoming ? 'in' : 'out',
                        text: text || (attachedMedia ? `[File: ${path.basename(attachedMedia)}]` : ''),
                        timestamp,
                        ...(status && { status }),
                        ...(attachedMedia && { mediaFile: attachedMedia }),
                        ...(fetchError && { fetchError })
                    });
                } else {
                    // Check if it's a known non-text type (e.g. "Sticker")
                    const isSticker = await bubble.$('img[src*="sticker"]') !== null;
                    messages.push({
                        id: dataId,
                        skipped: true,
                        type: isSticker ? 'sticker' : 'unknown',
                        rawHTML: await bubble.evaluate(el => el.outerHTML).catch(() => 'HTML unavailable')
                    });
                }
            } catch { /* Skip broken bubbles */ }
        }

        return { success: true, data: { contact, messages, count: messages.length } };
    }

    /**
     * get_contacts — Reads the contacts.csv file directly and returns the array of saved names.
     */
    async _getContacts(sel, workerIndex) {
        const csvPath = path.join(__dirname, 'contacts.csv');
        let csvContacts = [];
        if (fs.existsSync(csvPath)) {
            const raw = fs.readFileSync(csvPath, 'utf8');
            const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
            if (lines.length > 0 && lines[0].toLowerCase() === 'name') {
                csvContacts = lines.slice(1);
            } else {
                csvContacts = lines;
            }
        }

        // Real-time addition: Scrape visible chats for unread counts
        let liveUpdates = [];
        try {
            const page = await this.getPage(workerIndex);

            // Navigate to WhatsApp if not already there, with a reasonable timeout
            await this.ensurePage(page).catch(() => { });

            // Check if we are actually at the chat list (logged in)
            const isAtChatList = await page.waitForSelector(sel.chatListRow, { timeout: 5000 }).catch(() => null);

            if (isAtChatList) {
                const rows = await page.$$(sel.chatListRow);
                for (const row of rows) {
                    const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
                    const name = titleEl ? await titleEl.getAttribute('title') || await titleEl.innerText() : null;
                    if (!name) continue;

                    let unreadCount = 0;
                    // Use unreadBadgeAlt to reliably grab the container holding badges/icons, separate from time
                    const badge = await row.$(sel.unreadBadge) || await row.$(sel.unreadBadgeAlt);
                    if (badge) {
                        const text = (await badge.innerText().catch(() => '')).trim();
                        const digits = text.replace(/[^0-9]/g, '');
                        if (digits.length > 0) {
                            unreadCount = parseInt(digits, 10);
                        }
                    }
                    if (name.toLowerCase() !== 'locked chats') {
                        liveUpdates.push({ name, unreadCount });
                    }
                }
            }
        } catch (err) {
            console.error('[WhatsApp] Failed to scrape real-time unread counts:', err.message);
        }

        // Merge CSV contacts with live updates (prefer live unread counts)
        const finalContacts = csvContacts.map(name => {
            const live = liveUpdates.find(u => u.name === name);
            return { name, unreadCount: live?.unreadCount || 0 };
        });

        // Add any NEW live contacts not in CSV
        for (const live of liveUpdates) {
            if (!finalContacts.some(c => c.name === live.name)) {
                finalContacts.push(live);
            }
        }

        return { success: true, data: { contacts: finalContacts, count: finalContacts.length } };
    }

    /**
     * sync_contacts — Scrapes visible chats on WhatsApp and appends any unknowns to the CSV.
     * Note: WhatsApp dynamically loads chats. This only syncs what is currently rendered in the list.
     * Use a slow scroll loop or `get_chats` repeatedly over time to sync the entire historical history.
     */
    async _syncContacts(sel, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, sel.searchBox);

        console.log(`[WhatsApp] Starting thorough contact sync...`);

        // Clear search box to display full recent list
        const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
        if (searchBox) {
            await searchBox.click();
            await page.keyboard.press('Escape');
            await page.waitForTimeout(500);
        }

        const contactMap = new Map(); // Name -> { name, unreadCount }

        // Find the scrollable pane (usually #pane-side or the one containing the chat list)
        const paneSelector = '#pane-side, div[role="grid"], div.x1n2onr6.x1c9tyrk';

        // Perform more scroll steps to capture a larger portion of the list
        for (let i = 0; i < 70; i++) {
            const rows = await page.$$(sel.chatListRow);
            console.log(`[WhatsApp] Scroll step ${i + 1}: Found ${rows.length} rows`);

            for (const row of rows) {
                try {
                    const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
                    const title = titleEl ? await titleEl.getAttribute('title') || await titleEl.innerText() : null;
                    if (title && title.trim().length > 0) {
                        const name = title.trim();

                        // Extract unread count
                        let unreadCount = 0;
                        const badge = await row.$(sel.unreadBadge) || await row.$(sel.unreadBadgeAlt);
                        if (badge) {
                            const text = await badge.innerText().catch(() => '0');
                            unreadCount = parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;
                        }

                        if (!contactMap.has(name) || unreadCount > 0) {
                            contactMap.set(name, { name, unreadCount });
                        }
                    }
                } catch { /* Skip broken rows */ }
            }

            // Scroll down
            const scrolled = await page.evaluate((selector) => {
                const panes = document.querySelectorAll(selector);
                for (const pane of panes) {
                    if (pane.scrollHeight > pane.clientHeight) {
                        pane.scrollTop += 800;
                        return true;
                    }
                }
                return false;
            }, paneSelector);

            if (!scrolled) {
                console.log(`[WhatsApp] No scrollable container found for sync.`);
                break;
            }
            await page.waitForTimeout(800);
        }

        const allContacts = Array.from(contactMap.values());
        const visibleNames = allContacts.map(c => c.name);
        console.log(`[WhatsApp] Sync complete. Total unique contacts found: ${allContacts.length}`);

        // Update CSV with ONLY the found names
        const csvPath = path.join(__dirname, 'contacts.csv');
        const header = 'Name\n';
        const content = visibleNames.join('\n') + '\n';
        fs.writeFileSync(csvPath, header + content, 'utf8');

        return {
            success: true,
            data: {
                synced: allContacts.length,
                contacts: allContacts,
                totalFound: allContacts.length
            }
        };
    }

    /**
     * search_contact — Search for a contact and return matching results.
     * Payload: { query: "John" }
     */
    async _searchContact(sel, { query }, workerIndex) {
        if (!query) return { success: false, error: 'Missing "query" in payload.' };

        const page = await this.getPage(workerIndex);
        await this.ensurePage(page, sel.searchBox);

        const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
        if (!searchBox) throw new Error('Search box not found.');

        await searchBox.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await page.keyboard.type(query, { delay: 10 });
        
        // Wait for results with a specific locator or short timeout
        try {
            await page.waitForSelector(sel.chatListRow, { timeout: 3000 });
        } catch (e) {
            console.log(`[WhatsApp] Search results did not appear in 3s.`);
        }

        const rows = await page.$$(sel.chatListRow);
        const results = [];

        for (const row of rows) {
            const titleEl = await row.$(sel.chatListTitle);
            if (!titleEl) continue;
            const title = await titleEl.getAttribute('title');
            if (title) results.push({ name: title });
        }

        // Clear search
        await page.keyboard.press('Escape');

        return { success: true, data: { query, results, count: results.length } };
    }

    /**
     * mark_read — Open a chat (which marks all messages as read in WhatsApp).
     * Payload: { contact: "Contact Name" }
     */
    async _markRead(sel, { contact }, workerIndex) {
        if (!contact) return { success: false, error: 'Missing "contact" in payload.' };

        await this._openChat(sel, contact, workerIndex);
        return { success: true, data: { contact, markedRead: true } };
    }

    /**
     * reply_message — Send a reply in a currently open (or specified) chat.
     * Payload: { to: "Contact Name", text: "Reply text" }
     * Same as send_message but semantically clear for reply context.
     */
    async _replyMessage(sel, { contact, to, text }, workerIndex) {
        return this._sendMessage(sel, { to: to || contact, text }, workerIndex);
    }

    /**
     * get_unread — List chats that have unread messages.
     * Payload: (none)
     */
    async _getUnread(sel, workerIndex) {
        const page = await this.getPage(workerIndex);
        await this.ensurePage(page).catch(() => { });

        // Clear any active search first
        const searchBox = await page.$(sel.searchBox) || await page.$(sel.searchBoxAlt);
        if (searchBox) {
            await searchBox.click();
            await page.keyboard.press('Escape');
            await page.waitForTimeout(500);
        }

        const rows = await page.$$(sel.chatListRow);
        const unread = [];

        for (const row of rows) {
            try {
                const titleEl = await row.$(sel.chatListTitle) || await row.$(sel.chatListTitleAlt);
                const title = titleEl ? await titleEl.getAttribute('title') || await titleEl.innerText() : null;
                if (!title) continue;

                // Grab the badge container
                const badge = await row.$(sel.unreadBadge) || await row.$(sel.unreadBadgeAlt);
                if (badge) {
                    const text = (await badge.innerText().catch(() => '')).trim();
                    const digits = text.replace(/[^0-9]/g, '');

                    if (digits.length > 0) {
                        const count = parseInt(digits, 10);
                        if (count > 0 && title.toLowerCase() !== 'locked chats') {
                            unread.push({ name: title, unreadCount: count });
                        }
                    }
                }
            } catch { /* Skip broken rows */ }
        }

        return { success: true, data: { unread, count: unread.length } };
    }

    /**
     * bulk_send — Send the same message to multiple contacts.
     * Payload: { contacts: ["Contact A", "Contact B", ...], text: "Hello everyone!" }
     */
    async _bulkSend(sel, { contacts, text }, workerIndex) {
        if (!Array.isArray(contacts) || contacts.length === 0)
            return { success: false, error: 'Missing or empty "contacts" array.' };
        if (!text)
            return { success: false, error: 'Missing "text" in payload.' };

        const results = [];

        for (const contact of contacts) {
            try {
                const page = await this._openChat(sel, contact, workerIndex);
                await this._typeAndSend(sel, page, text);
                results.push({ contact, status: 'sent' });
            } catch (err) {
                results.push({ contact, status: 'failed', error: err.message });
            }

            // Small delay between sends to avoid rate-limiting
            const page = await this.getPage(workerIndex);
            await page.waitForTimeout(2000);
        }

        const sentCount = results.filter(r => r.status === 'sent').length;
        return {
            success: true,
            data: {
                total: contacts.length,
                sent: sentCount,
                failed: contacts.length - sentCount,
                results
            }
        };
    }
}

module.exports = WhatsAppAutomation;
