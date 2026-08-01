# OLAI: Multi-Agent Orchestration Platform & Inferencing Library

> **Rapid AI Workflow Creation, Zero-Cost Inferencing, and Automated Productization with Integrated UI**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v18.x+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18.x-61dafb.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5.x-blue.svg)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/Playwright-v1.x-45ba4b.svg)](https://playwright.dev/)
[![Netlify Status](https://img.shields.io/badge/Netlify-Live%20Demo-00C7B7?logo=netlify)](https://olai-orchestration.netlify.app)

> 🌐 **Live Interactive App**: [https://olai-orchestration.netlify.app](https://olai-orchestration.netlify.app)  
> 🔑 **Demo Credentials**: Email: `demo@olai.dev` | Password: `Password123!` (or click **⚡ Instant Demo Access**)  
> 🎬 **Watch Product Video**: [![OLAI Platform & Architecture Overview](https://img.youtube.com/vi/wNOn777NxqQ/maxresdefault.jpg)](https://youtu.be/wNOn777NxqQ "Watch OLAI Platform Walkthrough")

**OLAI (Open Line AI)** is an enterprise-grade, node-based multi-agent orchestration platform designed to replace traditional manual software development workflows with automated, prompt-driven AI pipelines. OLAI serves as a unified environment for chaining 50+ specialized nodes (AI reasoning, logic flow, API integrations, triggers, and media generation), featuring a zero-cost browser inferencing engine (`LLM_NOAPI_Automation`), local model execution (**Ollama**, **LM Studio**), and an instant application code exporter.

---

## 📑 Table of Contents

- [Architectural Overview](#-architectural-overview)
- [System Architecture Diagram](#-system-architecture-diagram)
- [Trigger & Streaming Workflow Pipeline](#-trigger--streaming-workflow-pipeline)
- [No-API Browser Automation Engine](#-no-api-browser-automation-engine)
- [Node Execution Lifecycle](#-node-execution-lifecycle)
- [Multi-Agent & RAG Memory Vault Architecture](#-multi-agent--rag-memory-vault-architecture)
- [Application Generator & Export Pipeline](#-application-generator--export-pipeline)
- [Key Product Features](#-key-product-features)
- [Repository Structure](#-repository-structure)
- [Getting Started](#-getting-started)
- [Security & Environment Controls](#-security--environment-controls)
- [Author & Copyright](#-author--copyright)

---

## 🏗 Architectural Overview

OLAI is architected around five core technical pillars:
1. **Interactive Visual Canvas**: Built with React and TypeScript, delivering a node-based workflow builder with real-time state visualization, prompt-to-workflow generation, and dynamic node palettes.
2. **Asynchronous Backend Engine**: Powered by Fastify/Express and TypeScript, handling non-blocking node graph resolution, topology sorting, parallel dependency execution, and dynamic API endpoints.
3. **Hybrid Inferencing Layer**:
   - **Cloud AI API Connectors**: Native support for Gemini 1.5 Pro, Claude 3.5 Sonnet, and OpenAI GPT-4.
   - **Local Model Execution**: Direct integration with Ollama and LM Studio for private, offline-capable model inferencing.
   - **Zero-Cost No-API Engine**: Proprietary Playwright automation wrapper (`LLM_NOAPI_Automation`) driving web sessions of ChatGPT, Gemini, and Claude for high-volume inferencing without API key charges.
4. **Trigger & Stream Workflow Engine**: Enables real-time event listener triggers (WhatsApp, Gmail, Cron schedules, Webhook POSTs) that execute streaming workflow graphs in the background.
5. **RAG Memory Vault**: Embedded vector storage using ChromaDB and local embedding models to maintain persistent context across multi-step agent interactions.

---

## 📐 System Architecture Diagram

The high-level architecture illustrates the decoupling between the user interface, backend API gateway, workflow orchestration engine, hybrid inferencing providers, and persistent storage layers.

```mermaid
graph TB
    subgraph Frontend["Frontend Layer (React 18 + Vite + TS)"]
        UI["Interactive Workflow Canvas"]
        Palette["Dynamic Node Palette"]
        Store["Auth & Workflow State (Zustand)"]
        Preview["Live App & Media Preview"]
    end

    subgraph Gateway["Backend API Gateway (Fastify / Express)"]
        Router["HTTP / WebSocket Router"]
        AuthMid["JWT Auth & Security Middleware"]
        ConfigMgr["Central Config & Secret Manager"]
    end

    subgraph CoreEngine["Workflow Orchestration Engine"]
        TopoSort["Topological Graph Parser"]
        StreamEng["Stream Workflow Engine"]
        NodeReg["Node Registry & Executor"]
        DataTransformer["Data Transformation & Schema Validator"]
    end

    subgraph InferencingLayer["Hybrid Inferencing & Automation Layer"]
        subgraph CloudAPI["Cloud AI Providers"]
            Gemini["Google Gemini API"]
            Claude["Anthropic Claude API"]
            OpenAI["OpenAI GPT API"]
        end

        subgraph LocalAI["Local Model Runners"]
            Ollama["Ollama (Llama 3 / Mistral)"]
            LMStudio["LM Studio Server"]
        end

        subgraph NoAPI["No-API Web Engine (LLM_NOAPI_Automation)"]
            PWContext["Playwright Browser Manager"]
            ProfileMgr["Multi-Profile Session Store"]
            TabController["ChatGPT / Claude / Gemini Web Automation"]
        end
    end

    subgraph Persistence["Persistence & Storage Layer"]
        PrismaDB[("SQLite / PostgreSQL (Prisma ORM)")]
        VectorVault[("ChromaDB Vector Memory Vault")]
        FileStore["Local Storage / Audio / Media Artifacts"]
    end

    UI <-->|"HTTP / WebSocket"| Router
    Palette --> UI
    Store <--> UI
    Preview <--> Router

    Router --> AuthMid
    AuthMid --> ConfigMgr
    Router --> CoreEngine

    CoreEngine --> TopoSort
    TopoSort --> StreamEng
    StreamEng --> NodeReg
    NodeReg --> DataTransformer

    NodeReg --> CloudAPI
    NodeReg --> LocalAI
    NodeReg --> NoAPI

    NoAPI --> PWContext
    PWContext --> ProfileMgr
    ProfileMgr --> TabController

    CoreEngine <--> PrismaDB
    CoreEngine <--> VectorVault
    NodeReg <--> FileStore
```

---

## ⚡ Trigger & Streaming Workflow Pipeline

OLAI allows workflows to run both on-demand via manual user triggers and autonomously through event listeners. The sequence below details an event-driven trigger execution flow:

```mermaid
sequenceDiagram
    autonumber
    participant EventSource as External Event<br/>(WhatsApp/Gmail/Cron/Webhook)
    participant Listener as Trigger Listener<br/>(WebSocket/Push Listener)
    participant Engine as Stream Engine
    participant Resolver as Dependency Resolver
    participant Nodes as Execution Nodes
    participant Memory as RAG Memory Vault
    participant Output as Data Sink / API Endpoint

    EventSource->>Listener: Emit Event Payload (e.g. New Message / Email / HTTP POST)
    Listener->>Engine: Dispatch Trigger Event + Workflow ID
    Engine->>Engine: Load Workflow Graph Schema
    Engine->>Resolver: Resolve Graph Topology & Dependencies
    Resolver-->>Engine: Execution Order (Node Chain)
    
    loop For Each Node in Execution Order
        Engine->>Nodes: Pass Upstream Input Payload + Settings
        alt Is AI / RAG Node
            Nodes->>Memory: Query Relevant Vector Context
            Memory-->>Nodes: Return Context Chunks
        end
        Nodes->>Nodes: Execute Node Handler (API / Logic / Media)
        Nodes-->>Engine: Return Transformed Output Payload
    end

    Engine->>Output: Stream Result to Data API / Webhook / DB / UI Preview
```

---

## 🤖 No-API Browser Automation Engine

The `LLM_NOAPI_Automation` module is a zero-cost inferencing framework that automates browser sessions via Playwright, bypassing API costs by directly driving web interfaces for LLMs and services.

```mermaid
graph LR
    subgraph RequestHandler["Automation Request Handler"]
        Req["Incoming Prompt Task"]
        ProfileSelect["Profile & Worker Allocator"]
    end

    subgraph BrowserManager["Playwright Manager"]
        Context["Chromium Persistent Context"]
        ProfileStore["browser_data/ (Cookies & Profiles)"]
    end

    subgraph TargetTabs["Web Automation Drivers"]
        ChatGPTTab["ChatGPT Web UI<br/>(chatgpt.com)"]
        ClaudeTab["Claude Web UI<br/>(claude.ai)"]
        GeminiTab["Gemini Web UI<br/>(gemini.google.com)"]
        WATab["WhatsApp Web UI<br/>(web.whatsapp.com)"]
    end

    subgraph ResponseParser["DOM Observer & Streamer"]
        MutationObs["Mutation Observer"]
        TextExtractor["Markdown & Code Extractor"]
        ResponseQueue["Response Payload"]
    end

    Req --> ProfileSelect
    ProfileSelect --> Context
    Context --> ProfileStore
    Context --> TargetTabs

    TargetTabs --> ChatGPTTab
    TargetTabs --> ClaudeTab
    TargetTabs --> GeminiTab
    TargetTabs --> WATab

    ChatGPTTab --> MutationObs
    ClaudeTab --> MutationObs
    GeminiTab --> MutationObs

    MutationObs --> TextExtractor
    TextExtractor --> ResponseQueue
```

---

## 🔄 Node Execution Lifecycle

Every node in OLAI transitions through a deterministic state machine during workflow execution:

```mermaid
stateDiagram-v2
    [*] --> Idle : Workflow Initialized
    Idle --> Validating : Upstream Data Arrives
    
    state Validating {
        [*] --> CheckSchema
        CheckSchema --> VerifyTypes : Required Fields Present
        VerifyTypes --> [*] : Types Matched
    }

    Validating --> Executing : Input Validated
    Validating --> Failed : Schema Mismatch

    state Executing {
        [*] --> Processing
        Processing --> InvokingExternal : Calls API / LLM / Tool
        InvokingExternal --> AwaitingResponse
        AwaitingResponse --> OutputFormat : Payload Received
        OutputFormat --> [*]
    }

    Executing --> Retrying : Network Timeout / Rate Limit
    Retrying --> Executing : Retry Attempt < Max
    Retrying --> Failed : Max Retries Exceeded

    Executing --> Completed : Execution Success
    Completed --> Emitting : Emit Output Ports
    Emitting --> [*] : Pass to Downstream Nodes

    Failed --> ErrorHandled : Error Handler Node Attached
    Failed --> Terminated : No Error Handler
    ErrorHandled --> [*]
    Terminated --> [*]
```

---

## 🧠 Multi-Agent & RAG Memory Vault Architecture

OLAI employs a collaborative multi-agent pattern where specialized agents coordinate to construct, refine, and execute complex workflows while maintaining persistent memory.

```mermaid
graph TD
    UserPrompt["User Prompt / Goal"] --> PMAgent["Project Manager (PM) Agent"]

    subgraph AgentSwarm["Specialized Agent Swarm"]
        PMAgent --> ArchitectAgent["System Architect Agent"]
        PMAgent --> CodeAgent["Code Generation Agent"]
        PMAgent --> UIAgent["UI Generator Agent"]
        PMAgent --> QA-Agent["Testing & Verification Agent"]
    end

    subgraph SharedMemory["Shared RAG Memory Vault"]
        ChromaDB[("ChromaDB Vector Store")]
        Embeddings["Embedding Model (Local / Cloud)"]
        SessionStore["Session & Conversation History"]
    end

    ArchitectAgent <--> SharedMemory
    CodeAgent <--> SharedMemory
    UIAgent <--> SharedMemory
    QA-Agent <--> SharedMemory

    SharedMemory <--> ChromaDB
    ChromaDB <--> Embeddings
    SharedMemory <--> SessionStore

    QA-Agent --> VerifiedOutput["Production-Ready Workflow / Code"]
```

---

## 📦 Application Generator & Export Pipeline

Beyond running workflows inside the canvas, OLAI compiles workflow node graphs into standalone, production-ready Node.js/Fastify code packages.

```mermaid
graph LR
    Graph["Canvas Workflow Graph (JSON)"] --> Parser["AST & Topology Parser"]
    Parser --> Scaffolder["Code Template Scaffolder"]
    
    subgraph GeneratedPackage["Generated Application Package"]
        FastifyApp["server.js (Fastify Server)"]
        EnvConfig[".env.example Config"]
        NodeHandlers["src/handlers/ (Node Logic)"]
        PkgJson["package.json & Dependencies"]
    end

    Scaffolder --> FastifyApp
    Scaffolder --> EnvConfig
    Scaffolder --> NodeHandlers
    Scaffolder --> PkgJson

    GeneratedPackage --> ZipBundler["ZIP Exporter"]
    ZipBundler --> Download["Standalone Production Zip"]
```

---

## ✨ Key Product Features

- **Prompt-to-Workflow Engine**: Describe an automation goal in plain language (e.g., *"Listen for incoming emails with invoices, extract total amounts, save to database, and alert on WhatsApp"*), and OLAI automatically scaffolds the graph.
- **50+ Pre-Built Nodes**:
  - **AI Nodes**: ChatGPT, Gemini, Claude, Image Generation, Video Generation, Audio Processor (STT/TTS).
  - **Logic & Flow Control**: If/Else, Elif, Loop, Code Executor, Delay, Retry.
  - **Trigger Nodes**: WhatsApp Trigger, Gmail Trigger, Cron Schedule Trigger, Webhook Trigger.
  - **Integration Tools**: GitHub, Notion, Slack, Twitter/X, LinkedIn, Google Calendar, Weather, Zerodha.
- **Zero-Cost No-API Automation**: Automates browser sessions using Playwright for zero API bill inferencing.
- **Local Model Support**: Native connection to Ollama and LM Studio endpoints for offline privacy.
- **Automatic Code Export**: Export any workflow as a standalone Node.js microservice.
- **Enterprise Security**: Encryption key protection, JWT auth, and isolated `.env` configuration.

---

## 📂 Repository Structure

```text
OLAI-Main/
├── README.md                              # Main documentation & architecture guide
├── .gitignore                             # Root exclusion rules
├── SYNOPSIS.md                            # Executive summary & product vision
├── Guide.md                               # Complete user guide & node reference
├── OLAI_Technical_Planning_Document.md    # In-depth architectural specification
├── ZERO_CODE_NODE_GUIDE.md                # Guide for custom node creation
├── backend/                               # Fastify/Express backend system
│   ├── src/                               # TypeScript server source code
│   │   ├── config/                        # Server & secrets configuration
│   │   ├── controllers/                   # API endpoint controllers
│   │   ├── db/                            # Prisma ORM schemas & database setup
│   │   ├── middleware/                    # Auth & validation middleware
│   │   ├── routes/                        # REST API routes
│   │   ├── services/                      # Business logic & node execution services
│   │   └── server.ts                      # Server entry point
│   ├── LLM_NOAPI_Automation/              # Browser-driven zero-cost inferencing engine
│   │   ├── setup_profiles.js              # Browser profile wizard
│   │   └── src/                           # Playwright drivers & selectors
│   ├── .env.example                       # Environment template (NO SECRETS)
│   └── package.json
├── frontend/                              # Vite + React + TypeScript frontend
│   ├── src/
│   │   ├── components/                    # React canvas & UI components
│   │   ├── config/                        # Node registry & executors
│   │   ├── nodes/                         # Custom workflow node views & panels
│   │   ├── pages/                         # Dashboard & Playground views
│   │   └── store/                         # Zustand state management
│   ├── .env.example                       # Frontend environment template
│   └── package.json
├── node-configs/                          # JSON trigger & node schemas
└── Core/                                  # Platform core modules
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: v18.x or higher
- **npm** or **yarn**
- **Python**: 3.10+ (for audio processing and gTTS features)

### 1. Installation

Clone the repository to your local machine:
```bash
git clone https://github.com/Omkar-Hundre/Olai.git
cd Olai
```

### 2. Backend Setup

```bash
cd backend
npm install

# Copy configuration template
cp .env.example .env

# Start backend server
npm run dev
```
The backend server will start on `http://localhost:9000`.

### 3. Frontend Setup

In a new terminal window:
```bash
cd frontend
npm install

# Copy frontend config template
cp .env.example .env

# Start frontend dev server
npm run dev
```
Open your browser and navigate to `http://localhost:5173`.

---

## 🔒 Security & Environment Controls

Security and credential protection are built into OLAI's repository structure:
- **No Hardcoded Secrets**: All API keys, encryption keys, and JWT secrets are managed strictly via `.env` files.
- **Git Protection**: `.env`, `browser_data/`, `models/`, SQLite databases (`*.db`), temporary uploads, and personal CSV data are strictly ignored in `.gitignore`.
- **Sanitized Templates**: `.env.example` contains only non-sensitive placeholder variables.

---

## 👤 Author & Copyright

- **Creator & Owner**: **Omkar Raju Hundre**
- **LinkedIn**: [Omkar Hundre](https://www.linkedin.com/in/hundreomkar/)
- **GitHub**: [Omkar-Hundre](https://github.com/Omkar-Hundre/)
- **Project**: OLAI (Open Line AI)
