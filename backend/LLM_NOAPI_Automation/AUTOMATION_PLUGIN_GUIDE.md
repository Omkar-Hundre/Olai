# Adding a New Automation Plugin

## What is a plugin?

A self-contained folder inside `src/automations/` that automates one web application via Playwright.  
Examples: `chatgpt/`, `whatsapp/`, `gmail/`, `telegram/`, `facebook/`

The server auto-discovers and registers any valid folder at startup — **no config or server changes needed.**

---

## Folder Structure (per plugin)

```
src/automations/<your-plugin>/
├── index.js          ← Plugin class (required)
└── selectors.json    ← CSS selectors + URL (required)
```

---

## Step 1 — Create `selectors.json`

Define the target URL and all CSS selectors your plugin needs:

```json
{
    "url": "https://web.whatsapp.com/",
    "selectors": {
        "searchBox":    "div[data-testid=\"search-container\"] input",
        "chatInput":    "div[data-testid=\"conversation-compose-box-input\"]",
        "sendButton":   "button[data-testid=\"send\"]",
        "messageList":  "div[data-testid=\"msg-container\"]"
    }
}
```

---

## Step 2 — Create `index.js`

Extend `AutomationBase` and implement `execute(action, payload, workerIndex)`:

```js
const AutomationBase = require('../../core/AutomationBase');

class WhatsAppAutomation extends AutomationBase {
    constructor() {
        super('whatsapp');   // Must match folder name
    }

    getSupportedActions() {
        return ['send_message', 'get_chats'];
    }

    async execute(action, payload, workerIndex = 0) {
        switch (action) {
            case 'send_message': return await this._sendMessage(payload, workerIndex);
            case 'get_chats':    return await this._getChats(workerIndex);
            default:
                return { success: false, error: `Unknown action: ${action}` };
        }
    }

    async _sendMessage({ to, text }, workerIndex) {
        const sel = this.selectors.selectors;
        const page = await this.getPage(workerIndex, this.selectors.url);
        await this.ensurePage(page, sel.searchBox);

        // 1. Search for contact
        await page.fill(sel.searchBox, to);
        await page.waitForTimeout(1000);
        await page.keyboard.press('Enter');

        // 2. Type and send message
        await page.waitForSelector(sel.chatInput, { timeout: 10000 });
        await page.fill(sel.chatInput, text);
        await page.click(sel.sendButton);

        return { success: true, data: { sent: true, to, text } };
    }

    async _getChats(workerIndex) {
        const page = await this.getPage(workerIndex, this.selectors.url);
        await this.ensurePage(page);
        // ... extract chat list ...
        return { success: true, data: { chats: [] } };
    }
}

module.exports = WhatsAppAutomation;
```

---

## Step 3 — Drop the folder & restart

No config changes, no server edits. Just restart the server and the plugin is live:

```bash
# Confirm it loaded:
curl http://localhost:6547/v1/automations
# → { "data": [..., { "id": "whatsapp", "actions": ["send_message", "get_chats"] }] }

# Call it:
curl -X POST http://localhost:6547/v1/execute \
  -H "Content-Type: application/json" \
  -d '{ "automation": "whatsapp", "action": "send_message", "payload": { "to": "Dad", "text": "Hello!" } }'
```

---

## Available Helpers (from AutomationBase)

| Helper | Description |
|--------|-------------|
| `this.getPage(workerIndex, url)` | Get (or create) a Playwright Page for this automation |
| `this.ensurePage(page, selector?)` | Navigate to `selectors.url` if not already there, optional wait-for-selector |
| `this.selectors` | Parsed contents of your `selectors.json` |
| `this.browserManager.setTabBusy(name, idx, action, prompt?)` | Mark tab as busy with a task |
| `this.browserManager.setTabIdle(name, idx)` | Mark tab as idle after task completes |
| `this.browserManager.setTabError(name, idx, msg)` | Mark tab as errored |
| `this.browserManager.getStatus()` | Return full status of all tabs and workers |

---

## For Chat-Style LLMs Only

If you're adding another AI chat interface (like Perplexity, Mistral, etc.), extend `ChatAutomationBase` instead — you get full send/poll/extract logic for free:

```js
const ChatAutomationBase = require('../_shared/ChatAutomationBase');

class PerplexityAutomation extends ChatAutomationBase {
    constructor() { super('perplexity'); }
    // That's it. Just provide selectors.json with url + input + sendButton + response.
}

module.exports = PerplexityAutomation;
```

---

## Sharing Logic Across Plugins

Place reusable helpers in `src/automations/_shared/`:

```
src/automations/_shared/
├── ChatAutomationBase.js   ← Already exists (all LLM chat logic)
└── YourHelper.js           ← Add more shared helpers here
```

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/execute` | POST | Generic — call any plugin action |
| `/v1/chat/completions` | POST | Shorthand for `automation=<model>, action=chat` |
| `/v1/orchestrate` | POST | Multi-agent chat (batch, auto-queued) |
| `/v1/automations` | GET | List all plugins + their supported actions |
| `/v1/models` | GET | Legacy discovery endpoint |
| `/v1/workers/status` | GET | Browser/tab status with metadata |
| `/v1/manage/open?profile=N` | GET | Open browser window N for manual login |
| `/health` | GET | Service health + loaded plugins |
