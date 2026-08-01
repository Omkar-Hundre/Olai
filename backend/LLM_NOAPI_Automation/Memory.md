# LLM_NOAPI_Automation: Memory System

This document describes the Infinite Memory system — a Hybrid RAG (Retrieval-Augmented Generation) architecture that gives LLMs persistent, cross-model memory.

## Architecture

```
  User Query
      │
      ▼
  Node.js Server (:6547)
      │
      ├─── Short-Term Buffer (last 5 interactions, in-memory)
      │
      ├─── Long-Term RAG ──► Python Memory Service (:6548)
      │                        │
      │                        ├── Llama-3.2-3B (keyword extraction)
      │                        ├── ChromaDB (vector storage, disk-based)
      │                        └── SentenceTransformers (embeddings)
      │
      ▼
  Context Budgeting (max 6000 chars)
      │
      ▼
  Final Prompt = [System] + [Recent History] + [RAG Memories] + [User Query]
      │
      ▼
  Browser Automation → ChatGPT / Gemini / Claude
```

## How It Works

### 1. Short-Term Memory (Session Buffer)
- **Location**: Node.js in-memory (`sessionHistory` array in `server.js`)
- **Size**: Last 5 interactions (rolling buffer)
- **Scope**: Current server session only (lost on restart)
- **Purpose**: Provides immediate conversation continuity

### 2. Long-Term Memory (RAG)
- **Location**: Python Memory Service (`src/memory_service/`)
- **Storage**: ChromaDB with `PersistentClient` (`src/memory_service/memory_vault/`)
- **Embeddings**: `sentence-transformers` for semantic search
- **Parser**: Llama-3.2-3B-Instruct (local GGUF) for multi-query expansion
- **Scope**: Persistent across restarts, models, and sessions

### 3. Multi-Query Expansion
When a user asks a question, the local Llama model generates **3 distinct search variations** to improve retrieval from the vector database. This avoids missing relevant memories due to wording differences.

### 4. Recency Bias
All stored interactions include a `timestamp`. Results are sorted by recency so recent conversations are prioritized over old ones.

### 5. Context Budgeting
The system prevents prompt overflow by enforcing a character budget:

| Priority | Content | Behavior |
| :--- | :--- | :--- |
| 1 (Highest) | User's current query | Never truncated |
| 2 | Short-term session history | Dropped if still too large |
| 3 (Lowest) | Long-term RAG memories | Dropped first if over budget |

- **Budget**: 6000 characters max (configurable via `MAX_CONTEXT_CHARS` in `server.js`)
- **Pruning order**: Long-term → Short-term → never touch the user query

## Memory + Orchestration

### How Memory Works with Multi-Agent Calls
- **Single agent** (`/v1/chat/completions`): Memory is injected into the prompt.
- **Orchestration** (`/v1/orchestrate`): Each worker receives the **raw prompt** without memory injection. Memory is designed for conversational continuity, not parallel batch jobs.

### Cross-Model Continuity
Memory works across models. If you tell ChatGPT "My name is Alex" and then ask Gemini "What's my name?", Gemini will find your name in the RAG context via the memory service.

## File Structure

```
src/memory_service/
├── app.py              # Flask API server (:6548)
├── rag_core.py         # ChromaDB + Llama logic
├── memory_vault/       # Persistent ChromaDB data (auto-created)
└── models/             # Local GGUF model files
```

## API Endpoints (Memory Service — Internal)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/store` | Store a query/response interaction |
| `POST` | `/retrieve` | Retrieve relevant context for a query |
| `GET` | `/health` | Health check |

These are called automatically by `server.js`. You do not need to call them directly.

## Setup

The memory service starts **automatically** when you run `npm start`. It requires:
- Python 3.x with `pip install chromadb llama-cpp-python sentence-transformers huggingface_hub flask waitress`
- A GGUF model in `src/memory_service/models/`

## Constraints

1. **Disk-based**: ChromaDB data survives restarts (stored in `memory_vault/`).
2. **Context budget**: Total injected context is capped at 6000 characters to stay within browser LLM limits.
3. **Session buffer is volatile**: The last-5-interactions buffer resets on server restart; long-term RAG persists.
4. **One memory store**: All interactions from all models feed into the same ChromaDB collection, enabling cross-model recall.
5. **Orchestration bypasses memory**: Parallel batch calls via `/v1/orchestrate` do not inject RAG context (by design, to keep parallel calls independent).
