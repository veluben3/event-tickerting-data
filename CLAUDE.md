# EventHub — CLAUDE.md

## Project overview

EventHub is a full-stack SaaS event ticketing platform with three independently deployable services:

| Service | Stack | Port |
|---------|-------|------|
| `backend/` | Node.js · Express · Prisma · Kafka · PostgreSQL | 4000 |
| `AI-backend/` | Python 3.11 · FastAPI · LangChain · Qdrant · OpenAI | 8001 |
| `frontend/` | React 18 · Vite · TypeScript | 5173 |

Infrastructure: `docker-compose.yml` starts PostgreSQL, Redis, Kafka, and Zookeeper.

---

## Skills (`.agents/skills/`)

Skill files guide coding decisions in specific areas. Read the matching skill before editing:

| Skill                               | When to use |
|-------------------------------------|-------------|
| `.agents/skills/langchain/SKILL.md` | Retrieval, embedding, vector store, reranking |
| `.agents/skills/fastapi/SKILL.md`          | AI-backend routes, deps, error handling |
| `.agents/skills/python/SKILL.md`           | Module structure, Pydantic, service classes |
| `.agents/skills/nodejs/SKILL.md`           | Express routes, Prisma, Kafka producers |
| `.agents/skills/postgres/SKILL.md`         | Migrations, queries, schema |
| `.agents/skills/redis/SKILL.md`            | Caching, sessions |
| `.agents/skills/reactjs/SKILL.md`          | Component patterns, state, API calls |

---

## AI-backend architecture

```
AI-backend/
├── app/
│   ├── main.py               # FastAPI app factory + lifespan wiring
│   ├── api/routes.py         # Thin route handlers only
│   ├── core/config.py        # Pydantic Settings (env-driven, lru_cache)
│   ├── models/schemas.py     # All request/response DTOs
│   ├── services/
│   │   ├── embedder.py       # OpenAI or local HashEmbeddings
│   │   ├── vector_store.py   # Qdrant collection factory
│   │   ├── event_documents.py# Event → LangChain Document conversion
│   │   ├── ingestion_service.py  # Upsert events into Qdrant
│   │   └── search_service.py # Retrieve → rerank → enrich → answer
│   └── clients/
│       └── event_backend.py  # HTTP client for the Node backend
├── pyproject.toml
└── .env.example
```

### Search pipeline

1. **Preprocess** query (strip location fillers, detect free-event intent)
2. **Vector search** via Qdrant cosine similarity — fetches `top_k × 3` candidates
3. **Boost** by geo proximity (haversine) and free-event flag
4. **LLM rerank** top `rerank_top_n` candidates using `rerank_model` (default `gpt-4o`) with structured output — the "faithful judge" step
5. **Batch enrich** final results with concise match explanations (single LLM call, `answer_model`)
6. **Generate answer** — concierge-style summary of top results

### Key environment variables

```dotenv
OPENAI_API_KEY=           # Required for semantic search quality
EMBEDDING_PROVIDER=openai # or "local" (deterministic hash fallback)
EMBEDDING_VECTOR_SIZE=1536 # 1536 for text-embedding-3-small; 256 for local

RERANK_MODEL=gpt-4o       # Faithful relevance judge (post vector search)
ANSWER_MODEL=gpt-4o-mini  # Text generation for summaries and explanations

QDRANT_URL=               # Leave blank for local file-based Qdrant
QDRANT_LOCAL_PATH=./data/qdrant
QDRANT_COLLECTION=events_semantic_search
RERANK_TOP_N=15           # Max candidates sent to the reranker
```

---

## Running services

```bash
# Infrastructure
docker-compose up -d

# Backend (Node)
cd backend && npm install && npm run dev

# AI-backend (Python)
cd AI-backend && pip install -e . && uvicorn app.main:app --reload --port 8001

# Frontend
cd frontend && npm install && npm run dev
```

---

## Qdrant collection

- Distance: **Cosine**
- Vector size must match the embedding model. Dimension mismatch triggers automatic collection recreation.
- OpenAI `text-embedding-3-small` supports Matryoshka dimension reduction — set `EMBEDDING_VECTOR_SIZE` to desired size (256–1536).

---

## Development without API keys

Set `EMBEDDING_PROVIDER=local` to use deterministic `HashEmbeddings`. The hash fallback produces consistent vectors useful for ingestion/retrieval smoke tests, but has no semantic meaning — queries won't match by concept.

---

## Coding conventions

- Follow the matching `.skills/` file for every service.
- `AI-backend`: Python 3.11+, typed everywhere, Pydantic for all models.
- Keep route handlers thin — validate, call service, return typed response.
- LLM calls are async (`ainvoke`); vector search runs in a thread-pool executor.
- Two LLM roles: **reranker** (faithful, gpt-4o) and **writer** (fluent, gpt-4o-mini).
