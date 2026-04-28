import hashlib
import logging
import os
from abc import ABC, abstractmethod

from app.core.config import Settings

logger = logging.getLogger(__name__)

# OpenAI text-embedding-3-small native dimension (Matryoshka-capable)
_OPENAI_NATIVE_DIM = 1536


class EmbeddingsProvider(ABC):
    @abstractmethod
    def embed_query(self, text: str) -> list[float]: ...

    @abstractmethod
    def embed_documents(self, texts: list[str]) -> list[list[float]]: ...


class HashEmbeddings(EmbeddingsProvider):
    """Deterministic fallback embeddings for local development without models.

    Vectors are reproducible but carry no semantic meaning — only use for
    smoke-testing ingestion/retrieval, not for real search quality.
    """

    def __init__(self, size: int) -> None:
        self.size = size

    def _embed(self, text: str) -> list[float]:
        vector = [0.0] * self.size
        tokens = text.lower().split()
        if not tokens:
            return vector

        for token in tokens:
            digest = hashlib.sha256(token.encode("utf-8")).digest()
            for index in range(self.size):
                byte = digest[index % len(digest)]
                vector[index] += (byte / 255.0) - 0.5

        scale = float(len(tokens))
        return [value / scale for value in vector]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed(text)


class LocalEmbeddings(EmbeddingsProvider):
    """Wraps SentenceTransformer directly for local model inference."""

    def __init__(self, model_name: str, cache_dir: str) -> None:
        from sentence_transformers import SentenceTransformer

        logger.info(
            "Loading local SentenceTransformer model '%s' (cache: %s)",
            model_name,
            cache_dir,
        )
        self._model = SentenceTransformer(model_name, cache_folder=cache_dir)

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._model.encode(texts, normalize_embeddings=True).tolist()

    def embed_query(self, text: str) -> list[float]:
        return self._model.encode([text], normalize_embeddings=True).tolist()[0]


class OpenAIEmbeddings(EmbeddingsProvider):
    """Uses openai.OpenAI (sync) to generate embeddings."""

    def __init__(self, api_key: str, model: str, dimensions: int) -> None:
        import openai

        self._client = openai.OpenAI(api_key=api_key)
        self._model = model
        self._dimensions = dimensions

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        resp = self._client.embeddings.create(
            model=self._model,
            input=texts,
            dimensions=self._dimensions,
        )
        return [e.embedding for e in resp.data]

    def embed_query(self, text: str) -> list[float]:
        return self.embed_documents([text])[0]


def _build_local_embeddings(settings: Settings) -> EmbeddingsProvider:
    """Load a sentence-transformer model from local cache.

    The model is downloaded to ``settings.local_embedding_cache`` on first use
    and cached; subsequent runs are fully offline.
    """
    cache_dir = str(settings.local_embedding_cache.resolve())
    # Keep HF caches scoped to the project directory (HF_HOME replaces TRANSFORMERS_CACHE)
    os.environ.setdefault("HF_HOME", cache_dir)
    os.environ.setdefault("SENTENCE_TRANSFORMERS_HOME", cache_dir)

    try:
        return LocalEmbeddings(
            model_name=settings.local_embedding_model,
            cache_dir=cache_dir,
        )
    except Exception as exc:
        logger.warning(
            "Failed to load local SentenceTransformer model (%s). Falling back to HashEmbeddings.",
            exc,
        )
        return HashEmbeddings(size=settings.embedding_vector_size)


def build_embeddings(settings: Settings) -> EmbeddingsProvider:
    provider = (settings.embedding_provider or "local").lower()

    if provider == "openai" and settings.openai_api_key:
        # Support Matryoshka dimension reduction for text-embedding-3-small.
        dim = (
            settings.embedding_vector_size
            if settings.embedding_vector_size != 256
            else _OPENAI_NATIVE_DIM
        )
        return OpenAIEmbeddings(
            api_key=settings.openai_api_key,
            model=settings.openai_embedding_model,
            dimensions=dim,
        )

    if provider in ("local", "huggingface", "hf"):
        return _build_local_embeddings(settings)

    return HashEmbeddings(size=settings.embedding_vector_size)
