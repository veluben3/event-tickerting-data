from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "EventHub AI Backend"
    app_env: str = "development"
    ai_backend_port: int = 8001

    event_backend_url: str = "http://localhost:4000/api"
    qdrant_url: str | None = None
    qdrant_api_key: str | None = None
    qdrant_collection: str = "events_semantic_search"
    qdrant_local_path: Path = Path("./data/qdrant")

    # ── Embeddings ──────────────────────────────────────────────────────────
    # "local" — use a locally-downloaded HuggingFace model (default)
    # "openai" — remote OpenAI embeddings API
    # "hash"  — deterministic fallback (no semantic meaning)
    embedding_provider: str = "local"
    embedding_vector_size: int = 384  # matches all-MiniLM-L6-v2
    openai_api_key: str | None = None
    openai_embedding_model: str = "text-embedding-3-small"
    local_embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    local_embedding_cache: Path = Path("./data/hf-models")

    search_top_k: int = 8

    # LLM model roles: reranker is the faithful judge; answer is the fluent writer
    rerank_model: str = "gpt-4o"
    answer_model: str = "gpt-4o-mini"
    rerank_top_n: int = 15

    # ── Azure OpenAI ────────────────────────────────────────────────────────
    # If set, AzureChatOpenAI is used in place of ChatOpenAI. rerank_model and
    # answer_model above become the Azure *deployment names*.
    azure_openai_api_key: str | None = None
    azure_openai_endpoint: str | None = None
    azure_openai_api_version: str = "2024-08-01-preview"

    # ── Google AI (Gemini) ──────────────────────────────────────────────────
    # If GOOGLE_API_KEY is set, GoogleLLMClient is preferred over Azure and
    # plain OpenAI. rerank_model / answer_model are *ignored*; use the
    # gemini_* settings below instead.
    google_api_key: str | None = None
    gemini_rerank_model: str = "gemini-2.5-pro"     # high model (faithful judge)
    gemini_answer_model: str = "gemini-2.5-flash"   # fluent writer

    # ── Local LLM (Ollama fallback) ─────────────────────────────────────────
    # Install Ollama from https://ollama.ai, then run: ollama pull qwen2.5:3b
    ollama_base_url: str = "http://localhost:11434/v1"
    ollama_model: str = "qwen2.5:3b"

    # ── Performance tuning ──────────────────────────────────────────────────
    # Set to true when using a slow local model (Ollama) to skip optional LLM
    # steps (batch enrichment, answer generation) and return results faster.
    # The chat service still generates a summary via its own LLM call.
    llm_fast_mode: bool = False

    # ── Image generation (local Stable Diffusion) ───────────────────────────
    # Default model: stabilityai/sd-turbo (~2 GB download, 1-step inference)
    # Faster GPU alternatives: stabilityai/sdxl-turbo (~7 GB, higher quality)
    # Downloads are cached in <local_embedding_cache>/../diffusers/
    image_gen_model: str = "stabilityai/sd-turbo"
    # sd-turbo is a 1-step model; increase to 2-4 for slightly smoother results
    image_gen_steps: int = 1

    model_config = SettingsConfigDict(
      env_file=".env",
      env_file_encoding="utf-8",
      extra="ignore",
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    settings.qdrant_local_path.mkdir(parents=True, exist_ok=True)
    settings.local_embedding_cache.mkdir(parents=True, exist_ok=True)
    return settings
