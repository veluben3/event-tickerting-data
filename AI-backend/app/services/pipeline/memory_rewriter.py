"""Step 2: MemoryRewriter — rewrite follow-up queries to be standalone."""
from __future__ import annotations

import logging
from typing import Optional

from app.services.llm_factory import LLMClient

logger = logging.getLogger(__name__)


class MemoryRewriter:
    """Rewrite follow-up queries into standalone queries using conversation history."""

    def __init__(self, llm: Optional[LLMClient]) -> None:
        self._llm = llm

    async def rewrite(
        self,
        query: str,
        conversation_history: list[str] | None,
    ) -> str:
        """Return a standalone version of ``query`` given ``conversation_history``.

        If there is no history, or the LLM is unavailable, return ``query`` unchanged.
        """
        if not conversation_history or not self._llm:
            return query

        # Limit history to the last 6 turns to keep prompts short
        recent_history = conversation_history[-6:]
        history_text = "\n".join(f"- {turn}" for turn in recent_history)

        prompt = (
            "You are a query rewriter for a conversational event search engine.\n"
            "Given the conversation history and a follow-up question, rewrite the "
            "follow-up question into a concise, self-contained search query that "
            "captures the full intent without needing the history.\n"
            "If the query is already standalone, return it unchanged.\n"
            "Return ONLY the rewritten query — no explanations, no punctuation changes.\n\n"
            f"Conversation history:\n{history_text}\n\n"
            f"Follow-up question: {query}\n\n"
            "Standalone query:"
        )

        try:
            rewritten = await self._llm.complete([{"role": "user", "content": prompt}])
            rewritten = rewritten.strip()
            if rewritten:
                logger.debug("MemoryRewriter: '%s' → '%s'", query, rewritten)
                return rewritten
        except Exception:
            logger.warning("MemoryRewriter LLM call failed, using original query", exc_info=True)

        return query
