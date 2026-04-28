import asyncio
import logging
import math
import re

from app.services.llm_factory import LLMClient, build_chat_llm
from pydantic import BaseModel
from qdrant_client import models as qdrant_models

from app.core.config import Settings
from app.models.schemas import SearchRequest, SearchResponse, SearchResult
from app.services.vector_store import VectorStoreFactory

# Pipeline components
from app.services.pipeline.input_guard import InputGuard
from app.services.pipeline.memory_rewriter import MemoryRewriter
from app.services.pipeline.semantic_cache import SemanticCache
from app.services.pipeline.query_router import (
    QueryRouter,
    INTENT_EVENT_SEARCH,
    INTENT_EVENT_INFO,
    INTENT_CASUAL,
    INTENT_OUT_OF_SCOPE,
)
from app.services.pipeline.hybrid_retriever import HybridRetriever
from app.services.pipeline.crag_grader import (
    CRAGGrader,
    QUALITY_GOOD,
    QUALITY_AMBIGUOUS,
    QUALITY_NO_RESULTS,
)
from app.services.pipeline.output_guard import OutputGuard

logger = logging.getLogger(__name__)

_FILLER_PHRASES = ["near me", "around me", "nearby", "close to me", "in my area"]

# Conjunction words that may indicate a decomposable query
_CONJUNCTION_RE = re.compile(r"\b(and|or|also|as well as|plus)\b", re.IGNORECASE)

# Canned responses for non-search intents
_CASUAL_RESPONSE = "Hi! I can help you find events. What are you looking for?"
_OUT_OF_SCOPE_RESPONSE = (
    "I specialise in event discovery. Ask me about concerts, conferences, sports and more."
)
_NO_RESULTS_RESPONSE = (
    "I couldn't find events matching your query. "
    "Try broadening your search or checking a different city."
)
_AMBIGUOUS_PREFIX = "I found some events that may be relevant: "


# ---------------------------------------------------------------------------
# Structured-output schemas for LLM reranking and batch enrichment
# ---------------------------------------------------------------------------

class _RerankItem(BaseModel):
    event_id: str
    relevance_score: int  # 0–10
    reason: str


class _RerankResponse(BaseModel):
    rankings: list[_RerankItem]


class _Explanation(BaseModel):
    index: int  # 1-based
    explanation: str


class _EnrichResponse(BaseModel):
    explanations: list[_Explanation]


class _DecomposeResponse(BaseModel):
    sub_queries: list[str]


# ---------------------------------------------------------------------------
# Utility
# ---------------------------------------------------------------------------

def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometres."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


# ---------------------------------------------------------------------------
# SearchService
# ---------------------------------------------------------------------------

class SearchService:
    def __init__(self, settings: Settings, vector_store_factory: VectorStoreFactory) -> None:
        self.settings = settings
        self.vector_store = vector_store_factory.build()

        # Two distinct LLM roles:
        #   rerank_llm  — faithful relevance judge
        #   answer_llm  — fluent writer for summaries / explanations
        self._rerank_llm: LLMClient | None = build_chat_llm(settings, "rerank", temperature=0)
        self._answer_llm: LLMClient | None = build_chat_llm(settings, "answer", temperature=0)

        # Pipeline components
        self._input_guard = InputGuard()
        self._memory_rewriter = MemoryRewriter(self._answer_llm)
        self._semantic_cache = SemanticCache()
        self._query_router = QueryRouter()
        self._hybrid_retriever = HybridRetriever()
        self._crag_grader = CRAGGrader()
        self._output_guard = OutputGuard()

    # ------------------------------------------------------------------
    # Filter construction
    # ------------------------------------------------------------------

    def _build_filter(self, request: SearchRequest) -> qdrant_models.Filter | None:
        conditions: list[qdrant_models.FieldCondition] = []

        if request.filters and request.filters.status:
            conditions.append(
                qdrant_models.FieldCondition(
                    key="metadata.status",
                    match=qdrant_models.MatchValue(value=request.filters.status),
                )
            )
        if request.filters and request.filters.city:
            conditions.append(
                qdrant_models.FieldCondition(
                    key="metadata.city",
                    match=qdrant_models.MatchValue(value=request.filters.city),
                )
            )
        if request.filters and request.filters.category:
            conditions.append(
                qdrant_models.FieldCondition(
                    key="metadata.category",
                    match=qdrant_models.MatchValue(value=request.filters.category.upper()),
                )
            )

        return qdrant_models.Filter(must=conditions) if conditions else None

    # ------------------------------------------------------------------
    # Query preprocessing
    # ------------------------------------------------------------------

    def _preprocess_query(self, query: str) -> tuple[str, bool]:
        processed = query.lower()
        is_free_query = "free" in processed
        for phrase in _FILLER_PHRASES:
            processed = processed.replace(phrase, "")
        return processed.strip() or query, is_free_query

    # ------------------------------------------------------------------
    # Score boosting (geo + price)
    # ------------------------------------------------------------------

    def _apply_boosts(
        self,
        items: list[SearchResult],
        is_free_query: bool,
        user_lat: float | None,
        user_lon: float | None,
    ) -> list[SearchResult]:
        for item in items:
            if is_free_query and item.price_cents == 0:
                item.score += 0.8

            if user_lat is not None and user_lon is not None:
                if item.latitude and item.longitude:
                    dist_km = _haversine_km(user_lat, user_lon, item.latitude, item.longitude)
                    item.score += 0.5 / (1.0 + dist_km / 10.0)
                    item.location_context = f"{dist_km:.1f} km from you"

        items.sort(key=lambda x: x.score, reverse=True)
        return items

    # ------------------------------------------------------------------
    # LLM reranking — faithful relevance scoring (uses rerank_model)
    # ------------------------------------------------------------------

    async def _rerank(self, query: str, items: list[SearchResult]) -> list[SearchResult]:
        if not self._rerank_llm or len(items) <= 1:
            return items

        candidates_text = "\n\n".join(
            f"[{item.event_id}]\n"
            f"Title: {item.title}\n"
            f"Category: {item.category} | City: {item.city} | Date: {item.start_at}\n"
            f"Price: {item.price_cents / 100:.0f} {item.currency}\n"
            f"Description: {item.description[:200]}"
            for item in items
        )

        prompt = (
            f"You are a relevance judge for an event discovery platform.\n"
            f'User query: "{query}"\n\n'
            f"Score each event 0–10 for how well its TYPE and CATEGORY match the query. "
            f"10 = perfect theme match, 5 = generic event, 0 = completely unrelated category.\n"
            f"IMPORTANT: Do NOT penalise for location — location filtering is handled separately. "
            f"Focus only on whether the event type/activity matches what the user wants.\n"
            f"Example: query 'kids events' → children's camp=9, adult concert=2, coding bootcamp=1.\n\n"
            f"Events:\n{candidates_text}"
        )

        try:
            response: _RerankResponse = await self._rerank_llm.complete_structured(
                [{"role": "user", "content": prompt}], _RerankResponse
            )
            score_map = {r.event_id: r.relevance_score for r in response.rankings}
            for item in items:
                llm_score = score_map.get(item.event_id, 5)
                # Blend: 40% vector similarity, 60% LLM faithfulness
                # (raised vector weight so location-neutral reranking doesn't kill good results)
                item.score = item.score * 0.4 + (llm_score / 10.0) * 0.6
            items.sort(key=lambda x: x.score, reverse=True)
        except Exception:
            logger.warning("LLM reranking failed, falling back to vector scores", exc_info=True)

        return items

    # ------------------------------------------------------------------
    # Batch enrichment — single LLM call for all result explanations
    # ------------------------------------------------------------------

    async def _batch_enrich(self, query: str, items: list[SearchResult]) -> None:
        if not self._answer_llm or not items:
            return

        items_text = "\n\n".join(
            f"[{i + 1}] ID={item.event_id}\n"
            f"Title: {item.title} | Venue: {item.venue}, {item.city}\n"
            f"Date: {item.start_at} | Price: {item.price_cents / 100:.0f} {item.currency}\n"
            f"Description: {item.description[:300]}"
            for i, item in enumerate(items)
        )

        prompt = (
            f'For each event below, write ONE concise sentence (≤ 35 words) explaining why it '
            f'matches the query: "{query}". Focus on the specific overlap, not generic praise.\n\n'
            f"{items_text}"
        )

        try:
            response: _EnrichResponse = await self._answer_llm.complete_structured(
                [{"role": "user", "content": prompt}], _EnrichResponse
            )
            for exp in response.explanations:
                idx = exp.index - 1
                if 0 <= idx < len(items):
                    items[idx].ai_explanation = exp.explanation
        except Exception:
            logger.warning("Batch enrichment failed", exc_info=True)

    # ------------------------------------------------------------------
    # Answer generation — concierge summary
    # ------------------------------------------------------------------

    async def _generate_answer(
        self,
        query: str,
        results: list[SearchResult],
        user_lat: float | None,
        user_lon: float | None,
    ) -> str | None:
        if not self._answer_llm or not results:
            return None

        context_parts = []
        for i, res in enumerate(results[:5]):
            loc_info = f"at {res.venue}, {res.city}"
            if res.location_context:
                loc_info += f" ({res.location_context})"
            context_parts.append(
                f"[{i + 1}] {res.title} {loc_info}. "
                f"Starts: {res.start_at}. Price: {res.price_cents / 100:.0f} {res.currency}. "
                f"Description: {res.description[:300]}"
            )

        prompt = (
            f'You are an EventHub AI concierge. A user asked: "{query}"\n\n'
            f"Based on these search results, give a helpful 2–3 sentence summary of what's available. "
            f"Highlight the most relevant option and a specific reason it stands out. "
            f"Be factual — don't invent details not present in the results.\n\n"
            f"Results:\n" + "\n".join(context_parts) + "\n\nSummary:"
        )

        try:
            return await self._answer_llm.complete([{"role": "user", "content": prompt}])
        except Exception:
            logger.warning("Answer generation failed", exc_info=True)
            return None

    # ------------------------------------------------------------------
    # Vector search (internal helper)
    # ------------------------------------------------------------------

    async def _vector_search(
        self, query: str, k: int, qdrant_filter: qdrant_models.Filter | None
    ) -> list:
        loop = asyncio.get_event_loop()
        results = await loop.run_in_executor(
            None,
            lambda: self.vector_store.similarity_search_with_score(
                query=query, k=k, filter=qdrant_filter
            ),
        )
        # If strict filters produced nothing, retry without them
        if not results and qdrant_filter is not None:
            logger.warning(
                "Filtered vector search returned 0 results — retrying without filters"
            )
            results = await loop.run_in_executor(
                None,
                lambda: self.vector_store.similarity_search_with_score(
                    query=query, k=k, filter=None
                ),
            )
        return results

    def _get_embedding(self, query: str) -> list[float]:
        """Get embedding vector for a query string (sync, for cache lookups)."""
        try:
            return self.vector_store.embeddings.embed_query(query)
        except Exception:
            logger.warning("Failed to get query embedding for cache", exc_info=True)
            return []

    def _raw_to_search_results(self, raw_results: list) -> list[SearchResult]:
        """Convert raw Qdrant results to SearchResult objects."""
        return [
            SearchResult(
                event_id=doc.metadata["event_id"],
                id=doc.metadata["id"],
                title=doc.metadata["title"],
                description=doc.metadata["description"],
                city=doc.metadata["city"],
                category=doc.metadata["category"],
                venue=doc.metadata["venue"],
                address_line=doc.metadata.get("address_line"),
                state=doc.metadata.get("state"),
                country=doc.metadata.get("country"),
                latitude=doc.metadata.get("latitude"),
                longitude=doc.metadata.get("longitude"),
                start_at=doc.metadata["start_at"],
                end_at=doc.metadata["end_at"],
                price_cents=doc.metadata["price_cents"],
                currency=doc.metadata["currency"],
                status=doc.metadata["status"],
                banner_url=doc.metadata.get("banner_url"),
                image_urls=doc.metadata.get("image_urls", []),
                ticket_types=doc.metadata.get("ticket_types", []),
                sentiment=doc.metadata.get("sentiment", "balanced"),
                category_summary=doc.metadata.get("category_summary", ""),
                semantic_tags=doc.metadata.get("semantic_tags", []),
                organizer_id=doc.metadata.get("organizer_id"),
                score=float(score),
                metadata=doc.metadata,
            )
            for doc, score in raw_results
        ]

    # ------------------------------------------------------------------
    # Step 9 helper: decompose a conjunctive query into sub-queries
    # ------------------------------------------------------------------

    async def _decompose_query(self, query: str) -> list[str]:
        """Use LLM to decompose a compound query into 2 sub-queries."""
        if not self._answer_llm:
            return [query]

        prompt = (
            "A user sent a compound event-search query that may combine multiple intents.\n"
            f'Query: "{query}"\n\n'
            "Split it into exactly 2 simpler, standalone event search queries. "
            "Return ONLY the two queries, one per line, no numbering or explanation."
        )
        try:
            text = await self._answer_llm.complete([{"role": "user", "content": prompt}])
            lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
            if len(lines) >= 2:
                return lines[:2]
        except Exception:
            logger.warning("Query decomposition failed", exc_info=True)

        return [query]

    # ------------------------------------------------------------------
    # Step 10: Citations + Answer Enrichment
    # ------------------------------------------------------------------

    def _enrich_answer_with_citations(
        self, answer: str | None, results: list[SearchResult]
    ) -> tuple[str | None, list[str]]:
        """Add headers/bold titles to answer and build citations list."""
        citations = [
            f"{r.title} — {r.venue}, {r.city}" for r in results
        ]

        if not answer:
            return answer, citations

        enriched = answer

        # Wrap event titles in bold if they appear in the answer
        for result in results:
            title = result.title
            # Only wrap if not already bolded
            if f"**{title}**" not in enriched and title in enriched:
                enriched = enriched.replace(title, f"**{title}**")

        # Add "Top picks:" header if >= 2 results
        if len(results) >= 2:
            enriched = f"**Top picks:**\n\n{enriched}"

        # Append sources section
        if citations:
            sources_lines = "\n".join(f"{i+1}. {c}" for i, c in enumerate(citations))
            enriched = f"{enriched}\n\n**Sources:**\n{sources_lines}"

        return enriched, citations

    # ------------------------------------------------------------------
    # Core retrieval + rerank pipeline (reusable for decomposed queries)
    # ------------------------------------------------------------------

    async def _retrieve_and_rerank(
        self,
        query: str,
        request: SearchRequest,
        top_k: int,
        fetch_k: int,
    ) -> list[SearchResult]:
        """Run vector search → hybrid BM25 fusion → boosts → reranking."""
        processed_query, is_free_query = self._preprocess_query(query)

        raw_results = await self._vector_search(
            processed_query, fetch_k, self._build_filter(request)
        )
        items = self._raw_to_search_results(raw_results)

        # Geo + price boosts
        items = self._apply_boosts(items, is_free_query, request.latitude, request.longitude)

        # Step 5: Hybrid BM25 + RRF fusion
        items = self._hybrid_retriever.rerank_with_bm25(processed_query, items)

        # Step 6: LLM rerank
        rerank_pool = items[: min(self.settings.rerank_top_n, len(items))]
        rerank_pool = await self._rerank(query, rerank_pool)

        return rerank_pool[:top_k]

    # ------------------------------------------------------------------
    # Public entry point
    # ------------------------------------------------------------------

    async def search(self, request: SearchRequest) -> SearchResponse:
        top_k = request.top_k or self.settings.search_top_k
        fetch_k = top_k * 3

        # ── Step 1: InputGuard ────────────────────────────────────────────
        guard_result = self._input_guard.check(request.query)
        if not guard_result.is_safe:
            logger.warning("InputGuard rejected query: %s", guard_result.rejection_reason)
            return SearchResponse(
                query=request.query,
                answer=guard_result.rejection_reason or "Your query could not be processed.",
                count=0,
                results=[],
                answer_quality=QUALITY_NO_RESULTS,
                output_guard_passed=False,
            )

        sanitized_query = guard_result.sanitized_query

        # ── Step 2: Memory Rewrite ────────────────────────────────────────
        effective_query = await self._memory_rewriter.rewrite(
            sanitized_query, request.conversation_history
        )

        # ── Step 4: Query Router ──────────────────────────────────────────
        query_intent = self._query_router.route(effective_query)

        # Step 9 (Refuse gracefully) — casual and out-of-scope short-circuit
        if query_intent == INTENT_CASUAL:
            return SearchResponse(
                query=request.query,
                answer=_CASUAL_RESPONSE,
                count=0,
                results=[],
                query_intent=query_intent,
                answer_quality=QUALITY_NO_RESULTS,
                output_guard_passed=True,
            )

        if query_intent == INTENT_OUT_OF_SCOPE:
            return SearchResponse(
                query=request.query,
                answer=_OUT_OF_SCOPE_RESPONSE,
                count=0,
                results=[],
                query_intent=query_intent,
                answer_quality=QUALITY_NO_RESULTS,
                output_guard_passed=True,
            )

        # ── Step 3: Semantic Cache ────────────────────────────────────────
        query_embedding: list[float] = []
        cache_hit = False
        cached_entry = None

        loop = asyncio.get_event_loop()
        try:
            query_embedding = await loop.run_in_executor(
                None, lambda: self._get_embedding(effective_query)
            )
            if query_embedding:
                cached_entry = self._semantic_cache.lookup(query_embedding)
        except Exception:
            logger.warning("Semantic cache lookup failed", exc_info=True)

        if cached_entry is not None:
            cache_hit = True
            logger.debug("Returning cached results for query: %s", effective_query)
            final_items: list[SearchResult] = cached_entry.results
            cached_answer: str | None = cached_entry.answer
            enriched_answer, citations = self._enrich_answer_with_citations(
                cached_answer, final_items
            )
            final_answer, guard_passed = self._output_guard.check(enriched_answer)
            return SearchResponse(
                query=request.query,
                answer=final_answer,
                count=len(final_items),
                results=final_items,
                cache_hit=True,
                query_intent=query_intent,
                answer_quality=QUALITY_GOOD,
                citations=citations,
                output_guard_passed=guard_passed,
            )

        # ── Steps 5+6: Hybrid Retrieval + Rerank ─────────────────────────
        final_items = await self._retrieve_and_rerank(
            effective_query, request, top_k, fetch_k
        )

        # ── Step 7: CRAG Grading ──────────────────────────────────────────
        final_items = self._crag_grader.grade_results(final_items)

        # ── Step 8: Quality Routing ───────────────────────────────────────
        answer_quality = self._crag_grader.determine_quality(final_items)

        # Step 9 (Incorrect branch): no usable results
        if answer_quality == QUALITY_NO_RESULTS:
            return SearchResponse(
                query=request.query,
                answer=_NO_RESULTS_RESPONSE,
                count=0,
                results=[],
                query_intent=query_intent,
                answer_quality=QUALITY_NO_RESULTS,
                output_guard_passed=True,
            )

        # Step 9 (Decompose branch): ambiguous + conjunctive event_search query
        if (
            answer_quality == QUALITY_AMBIGUOUS
            and query_intent == INTENT_EVENT_SEARCH
            and _CONJUNCTION_RE.search(effective_query)
        ):
            logger.debug("Attempting query decomposition for: %s", effective_query)
            sub_queries = await self._decompose_query(effective_query)
            if len(sub_queries) >= 2:
                sub_results_lists = await asyncio.gather(
                    *[
                        self._retrieve_and_rerank(sq, request, top_k, fetch_k)
                        for sq in sub_queries
                    ]
                )
                # Merge and deduplicate by event_id
                seen_ids: set[str] = set()
                merged: list[SearchResult] = []
                for sub_list in sub_results_lists:
                    for item in sub_list:
                        if item.event_id not in seen_ids:
                            seen_ids.add(item.event_id)
                            merged.append(item)
                merged.sort(key=lambda x: x.score, reverse=True)

                # Re-run CRAG grading on merged results
                final_items = self._crag_grader.grade_results(merged[:top_k])
                answer_quality = self._crag_grader.determine_quality(final_items)

                if answer_quality == QUALITY_NO_RESULTS:
                    return SearchResponse(
                        query=request.query,
                        answer=_NO_RESULTS_RESPONSE,
                        count=0,
                        results=[],
                        query_intent=query_intent,
                        answer_quality=QUALITY_NO_RESULTS,
                        output_guard_passed=True,
                    )

        # Batch enrichment and answer generation run in parallel.
        # In fast_mode (Ollama) we skip both to avoid 2 extra slow LLM calls —
        # the chat service generates its own summary after getting search results.
        if self.settings.llm_fast_mode:
            raw_answer = None
        else:
            _, raw_answer = await asyncio.gather(
                self._batch_enrich(effective_query, final_items),
                self._generate_answer(
                    effective_query, final_items, request.latitude, request.longitude
                ),
            )

        # Step 8 (Ambiguous branch): prefix the answer
        if answer_quality == QUALITY_AMBIGUOUS and raw_answer:
            raw_answer = _AMBIGUOUS_PREFIX + raw_answer

        # ── Step 10: Citations + Answer Enrichment ────────────────────────
        enriched_answer, citations = self._enrich_answer_with_citations(
            raw_answer, final_items
        )

        # ── Step 11: Output Guard ─────────────────────────────────────────
        final_answer, guard_passed = self._output_guard.check(enriched_answer)

        # Store in semantic cache (use pre-enrichment answer for cache)
        if query_embedding:
            try:
                self._semantic_cache.store(
                    embedding=query_embedding,
                    query=effective_query,
                    results=final_items,
                    answer=raw_answer,
                )
            except Exception:
                logger.warning("Semantic cache store failed", exc_info=True)

        # ── Step 12: Final Response ───────────────────────────────────────
        return SearchResponse(
            query=request.query,
            answer=final_answer,
            count=len(final_items),
            results=final_items,
            cache_hit=cache_hit,
            query_intent=query_intent,
            answer_quality=answer_quality,
            citations=citations,
            output_guard_passed=guard_passed,
        )
