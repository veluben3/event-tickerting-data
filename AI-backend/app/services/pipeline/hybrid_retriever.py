"""Step 5: HybridRetriever — dense + sparse BM25 retrieval with RRF fusion."""
from __future__ import annotations

import logging
import math
from typing import Any

logger = logging.getLogger(__name__)

# RRF rank fusion constant
_RRF_K = 60


# ---------------------------------------------------------------------------
# Lightweight BM25 implementation (used when rank_bm25 is unavailable)
# ---------------------------------------------------------------------------

class _SimpleBM25:
    """Minimal BM25 implementation — no external dependency required."""

    def __init__(self, corpus: list[list[str]], k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b
        self.corpus = corpus
        self.doc_count = len(corpus)
        self.avg_dl = sum(len(d) for d in corpus) / max(self.doc_count, 1)

        # term → document frequency
        self.df: dict[str, int] = {}
        for doc in corpus:
            for term in set(doc):
                self.df[term] = self.df.get(term, 0) + 1

    def _idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return math.log((self.doc_count - df + 0.5) / (df + 0.5) + 1)

    def score(self, doc_idx: int, query_terms: list[str]) -> float:
        doc = self.corpus[doc_idx]
        dl = len(doc)
        tf_map: dict[str, int] = {}
        for t in doc:
            tf_map[t] = tf_map.get(t, 0) + 1

        total = 0.0
        for term in query_terms:
            if term not in tf_map:
                continue
            tf = tf_map[term]
            idf = self._idf(term)
            numerator = tf * (self.k1 + 1)
            denominator = tf + self.k1 * (1 - self.b + self.b * dl / self.avg_dl)
            total += idf * (numerator / denominator)
        return total

    def get_scores(self, query_terms: list[str]) -> list[float]:
        return [self.score(i, query_terms) for i in range(self.doc_count)]


def _tokenize(text: str) -> list[str]:
    """Simple whitespace + punctuation tokenizer, lowercased."""
    import re
    return re.findall(r"[a-z0-9]+", text.lower())


# ---------------------------------------------------------------------------
# RRF fusion
# ---------------------------------------------------------------------------

def _rrf_fuse(
    dense_ranked: list[Any],   # ordered list of items (best first)
    sparse_ranked: list[Any],  # ordered list of same items (best first)
    k: int = _RRF_K,
) -> list[Any]:
    """Merge two ranking lists using Reciprocal Rank Fusion."""
    # Map item → rrf score
    scores: dict[int, float] = {}

    for rank, item in enumerate(dense_ranked):
        iid = id(item)
        scores[iid] = scores.get(iid, 0.0) + 1.0 / (k + rank + 1)

    for rank, item in enumerate(sparse_ranked):
        iid = id(item)
        scores[iid] = scores.get(iid, 0.0) + 1.0 / (k + rank + 1)

    # Build a union of all items (dense first for deduplication)
    seen: set[int] = set()
    all_items: list[Any] = []
    for item in (*dense_ranked, *sparse_ranked):
        iid = id(item)
        if iid not in seen:
            seen.add(iid)
            all_items.append(item)

    all_items.sort(key=lambda x: scores.get(id(x), 0.0), reverse=True)
    return all_items


# ---------------------------------------------------------------------------
# HybridRetriever
# ---------------------------------------------------------------------------

class HybridRetriever:
    """Combines dense (Qdrant) and sparse (BM25) retrieval via RRF."""

    def rerank_with_bm25(
        self,
        query: str,
        dense_results: list[Any],   # list of SearchResult ordered by vector score
    ) -> list[Any]:
        """Apply BM25 sparse scoring to the dense candidates, then fuse with RRF.

        Parameters
        ----------
        query:
            The (preprocessed) search query.
        dense_results:
            SearchResult objects already ordered by vector similarity (best first).
        """
        if not dense_results:
            return dense_results

        query_terms = _tokenize(query)
        if not query_terms:
            return dense_results

        # Build corpus from the dense result descriptions + titles
        corpus_texts: list[str] = []
        for item in dense_results:
            combined = f"{item.title} {item.description} {item.category} {item.city}"
            corpus_texts.append(combined)

        tokenized_corpus = [_tokenize(text) for text in corpus_texts]

        try:
            from rank_bm25 import BM25Okapi  # type: ignore[import]
            bm25 = BM25Okapi(tokenized_corpus)
            sparse_scores: list[float] = list(bm25.get_scores(query_terms))
        except ImportError:
            logger.debug("rank_bm25 not available, using built-in BM25")
            bm25_impl = _SimpleBM25(tokenized_corpus)
            sparse_scores = bm25_impl.get_scores(query_terms)

        # Build a sparse-ranked list (sort by BM25 score, descending)
        indexed = list(enumerate(dense_results))
        indexed_sparse = sorted(indexed, key=lambda t: sparse_scores[t[0]], reverse=True)
        sparse_ranked = [item for _, item in indexed_sparse]

        fused = _rrf_fuse(dense_results, sparse_ranked)
        logger.debug(
            "HybridRetriever: %d dense + BM25 sparse → %d fused results",
            len(dense_results),
            len(fused),
        )
        return fused
