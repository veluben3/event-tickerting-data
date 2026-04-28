"""Step 3: SemanticCache — in-memory semantic similarity cache for search results."""
from __future__ import annotations

import logging
import math
import time
from dataclasses import dataclass, field
from typing import Any

logger = logging.getLogger(__name__)

_SIMILARITY_THRESHOLD = 0.95
_MAX_AGE_SECONDS = 300
_MAX_SIZE = 100


def _cosine_similarity(a: tuple[float, ...], b: tuple[float, ...]) -> float:
    """Compute cosine similarity between two embedding vectors."""
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


@dataclass
class CacheEntry:
    results: Any           # list[SearchResult]
    timestamp: float
    query: str
    answer: str | None = None
    embedding: tuple[float, ...] = field(default_factory=tuple)


class SemanticCache:
    """In-memory semantic cache keyed by query embeddings.

    Stores up to ``_MAX_SIZE`` entries; evicts the oldest on overflow.
    A cache hit requires cosine similarity >= 0.95 and age < 300 s.
    """

    def __init__(self) -> None:
        # Ordered dict: insertion order used for LRU eviction
        self._store: dict[int, CacheEntry] = {}
        self._counter: int = 0  # monotonic insertion key

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def lookup(
        self, embedding: list[float]
    ) -> CacheEntry | None:
        """Return a matching ``CacheEntry`` if one exists, else ``None``."""
        query_vec = tuple(embedding)
        now = time.monotonic()

        best_entry: CacheEntry | None = None
        best_sim: float = -1.0

        for entry in self._store.values():
            if now - entry.timestamp > _MAX_AGE_SECONDS:
                continue
            sim = _cosine_similarity(query_vec, entry.embedding)
            if sim > best_sim:
                best_sim = sim
                best_entry = entry

        if best_entry is not None and best_sim >= _SIMILARITY_THRESHOLD:
            logger.debug("SemanticCache HIT (similarity=%.4f)", best_sim)
            return best_entry

        return None

    def store(
        self,
        embedding: list[float],
        query: str,
        results: Any,
        answer: str | None = None,
    ) -> None:
        """Add an entry to the cache, evicting the oldest if at capacity."""
        if len(self._store) >= _MAX_SIZE:
            # Evict the oldest insertion (lowest key)
            oldest_key = min(self._store.keys())
            del self._store[oldest_key]

        self._counter += 1
        self._store[self._counter] = CacheEntry(
            results=results,
            timestamp=time.monotonic(),
            query=query,
            answer=answer,
            embedding=tuple(embedding),
        )
        logger.debug("SemanticCache STORE (size=%d)", len(self._store))
