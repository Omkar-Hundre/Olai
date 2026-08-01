# LLM_NOAPI_Automation: Architecture Analysis & Integration Guide

## 1. Implemented Modular Architecture

The `LLM_NOAPI_Automation` project has been refactored into a modular architecture to separate the core automation logic from the API server.

### Core Components (`src/core`)
- **Driver (`src/core/driver/BrowserManager.js`)**: Manages the Playwright browser context and page instances. It handles the "headless" browser and persistent sessions.
- **Models (`src/core/models/BaseModel.js`)**: A generic handler for interacting with AI models. It navigates to the model's URL, inputs prompts, handles file uploads, and extracts responses.
- **Configuration (`src/core/config/selectors.json`)**: A JSON file containing all CSS selectors and URLs. **Modify this file** to fix issues if ChatGPT/Gemini/Claude update their UI.
- **Entry Point (`src/core/index.js`)**: The main interface for the library.

### API Server (`src/server.js`)
A lightweight Express.js server that imports `LLMAutomation` from the core library and exposes it via HTTP endpoints.

---

## 2. Integration Guide for Developers & Agents

### Option A: Running as a Microservice (Recommended)

The easiest way to integrate is to run this project as a standalone background service.

**1. Setup & Run:**
```bash
# 1. Install Node dependencies
npm install

# 2. Install Python dependencies (for Infinite Memory)
pip install -r src/memory_service/requirements.txt

# 3. Download Local Models (Runs once)
python src/memory_service/download_models.py

# 4. Setup Browsers (Login to accounts once)
npm run setup

# 5. Start the System (Two terminals)
# Terminal A: Memory Service
python src/memory_service/app.py

# Terminal B: Main Server
npm start
# Server listens on http://localhost:6547
```

**2. Client Integration (Node.js Example):**
```javascript
const axios = require('axios');

async function askLLM(model, prompt) {
  try {
    const response = await axios.post('http://localhost:6547/v1/chat/completions', {
      model: model, // 'chatgpt', 'gemini', or 'claude'
      prompt: prompt
    });
    return response.data;
  } catch (error) {
    console.error("LLM Error:", error.message);
  }
}

// Usage
askLLM('gemini', 'Explain quantum computing').then(console.log);
```

**3. Client Integration (Python Example):**

**Basic Text Prompt:**
```python
import requests

def ask_llm(model, prompt):
    url = "http://localhost:6547/v1/chat/completions"
    payload = {
        "model": model,
        "prompt": prompt
    }
    try:
        response = requests.post(url, json=payload)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error: {e}")
        return None

# Usage
result = ask_llm("chatgpt", "Write a python function to reverse a string.")
if result:
    print(f"Response: {result['text']}")
    if result.get('json'):
        print(f"Parsed JSON: {result['json']}")
```

**Image Upload Prompt:**
```python
import requests

def ask_llm_with_image(model, prompt, image_path):
    url = "http://localhost:6547/v1/chat/completions"
    data = {
        "model": model,
        "prompt": prompt
    }
    files = {
        "files": open(image_path, "rb")
    }
    
    try:
        response = requests.post(url, data=data, files=files)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"Error: {e}")
        return None

# Usage
# result = ask_llm_with_image("gemini", "Describe this image", "./photo.jpg")
```

### Option B: Direct Library Integration (Node.js only)

If you are building a Node.js app and want to skip the HTTP overhead, you can import the core library directly.

```javascript
const { LLMAutomation } = require('./src/core');

async function main() {
    const llm = new LLMAutomation();
    await llm.init(); // Launches browser
    
    const response = await llm.chat('claude', 'Hello world');
    console.log(response.text);
}

main();
```

---

## 3. Configuration & Maintenance

### Updating Selectors
If an AI provider changes their website layout, the automation might break. You do **not** need to touch the code. 

1. Open `src/core/config/selectors.json`.
2. Update the CSS selector for the broken element (e.g., `input` or `sendButton`).
3. Restart the server.

Example `selectors.json`:
```json
{
  "chatgpt": {
    "url": "https://chatgpt.com/",
    "selectors": {
      "input": "#prompt-textarea",
      "sendButton": "button[data-testid=\"send-button\"]"
    }
  }
}
```
