# OLAI: Multi-Agent Orchestration Platform & Inferencing Library

> **Rapid AI Workflow Creation and Automation with Integrated UI**

OLAI (Open Line AI) is a node-based, multi-agent orchestration platform designed to streamline the development and integration of AI-powered automations. It serves as a unified environment for creating complex AI workflows through an intuitive, prompt-driven interface, drastically reducing the time required to move from concept to implementation.

---

## 🌟 Key Features

- **Dynamic Workflow Orchestration**: High-density, node-based execution engine for chaining 50+ specialized nodes (Text, JSON, Logic, Media, and Triggers).
- **Prompt-to-Workflow**: Transform natural language instructions into functional, node-based automation structures automatically.
- **Zero-Cost No-API Automation**: Proprietary browser-automation engine (`LLM_NOAPI_Automation`) driving web interfaces for ChatGPT, Gemini, and Claude for zero-cost inferencing.
- **Multi-Model & Local AI Support**: Unified orchestration across cloud providers (Gemini 1.5 Pro, Claude 3.5) and local LLM runners (**Ollama**, **LM Studio**).
- **Direct Code Export**: Download any generated automation as a standardized Node.js project ready for production integration.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.x or higher
- **npm** or **yarn**
- **Python**: 3.10+ (for backend automation tools)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/Omkar-Hundre/Olai.git
   cd Olai
   ```

2. **Backend Setup**:
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Add your environment variables in .env
   npm run dev
   ```

3. **Frontend Setup**:
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```

---

## 📁 Repository Structure

```text
OLAI-Main/
├── backend/               # Fastify/Express Backend API & Services
│   ├── src/               # Core backend routes, controllers, and services
│   └── LLM_NOAPI_Automation/ # Browser-driven automation engine
├── frontend/              # React / Vite Workflow Canvas & Node UI
├── Core/                  # Platform core engines & node definitions
├── node-configs/          # JSON node configurations & trigger schemas
├── Guide.md               # User & Development Guide
└── SYNOPSIS.md            # Technical Synopsis & Architecture Overview
```

---

## 🔒 Security & Privacy

This project strictly follows security best practices:
- Environment variables (`.env`) are excluded from Git.
- Local browser data sessions, API keys, and databases are strictly gitignored.
- Use `.env.example` templates to configure your local keys securely.

---

## 👤 Author

- **Creator**: Omkar Raju Hundre
- **Project**: OLAI (Open Line AI)
