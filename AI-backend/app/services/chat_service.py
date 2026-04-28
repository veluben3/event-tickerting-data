from __future__ import annotations

import json
import logging
from typing import Any

from app.models.schemas import ChatEventResult, ChatRequest, ChatResponse, SearchFilters, SearchRequest
from app.services.llm_factory import LLMClient, build_chat_llm
from app.services.search_service import SearchService

logger = logging.getLogger(__name__)

_SYSTEM_TEMPLATE = (
    "You are EventHub AI Assistant — a friendly, expert event concierge. "
    "Help users discover events, explore their interests, and decide what to attend. "
    "When a user asks about events, searches for something, or mentions wanting to find events, "
    "ALWAYS call the search_events tool with an appropriate query. "
    "After getting search results, summarise the best 2-3 options naturally in your reply. "
    "For booking, tell users to click the **Book** button on the event cards shown in the chat. "
    "Keep responses conversational and concise (2–4 sentences). "
    "Never fabricate event details — only describe events returned by the search tool."
)


class ChatService:
    def __init__(self, search_service: SearchService, settings: Any) -> None:
        self._search = search_service
        self._settings = settings
        # High model — Gemini / Azure / OpenAI (chosen by llm_factory).
        self._llm: LLMClient = build_chat_llm(settings, "rerank", temperature=0.7)
        if self._llm is None:
            raise RuntimeError(
                "No LLM provider available. Ensure Ollama is running (ollama serve) "
                "or set GOOGLE_API_KEY / OPENAI_API_KEY."
            )
        self._tools = [
            {
                "type": "function",
                "function": {
                    "name": "search_events",
                    "description": (
                        "Search for events using semantic vector search. "
                        "Call this whenever the user mentions any kind of event, activity, or asks what to do."
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "Natural language search query, e.g. 'live music this weekend'",
                            },
                            "city": {
                                "type": "string",
                                "description": "Filter by city name (optional)",
                            },
                            "lat": {"type": "number", "description": "User latitude for geo-boosting (optional)"},
                            "lng": {"type": "number", "description": "User longitude for geo-boosting (optional)"},
                            "top_k": {
                                "type": "integer",
                                "description": "Number of results to return (default 6)",
                                "default": 6,
                            },
                        },
                        "required": ["query"],
                    },
                },
            }
        ]

    # ── Public API ────────────────────────────────────────────────────────────

    async def chat(self, req: ChatRequest) -> ChatResponse:
        system_text = self._build_system(req.user_context)
        messages: list[dict] = [{"role": "system", "content": system_text}]

        for m in req.messages:
            if m.role in ("user", "assistant"):
                messages.append({"role": m.role, "content": m.content})

        events: list[ChatEventResult] = []
        text = ""
        try:
            result = await self._llm.chat_with_tools(messages, self._tools)

            if result["tool_calls"]:
                for tc in result["tool_calls"]:
                    if tc["name"] == "search_events":
                        found = await self._run_search(tc["args"], req.user_context)
                        events = found[:6]
                        tool_result = json.dumps(
                            [e.model_dump() for e in events], default=str
                        )
                        # Feed the tool result back for a natural-language summary
                        follow_up_messages = messages + [
                            {
                                "role": "assistant",
                                "content": f"I'll search for: {tc['args'].get('query')}",
                            },
                            {
                                "role": "user",
                                "content": (
                                    f"Search results: {tool_result}. "
                                    "Now provide a natural, concise summary of the best options."
                                ),
                            },
                        ]
                        text = await self._llm.complete(follow_up_messages)
            else:
                text = result["content"] or ""

        except Exception as exc:
            logger.warning("chat_service error: %s", exc)
            text = "Sorry, I ran into a problem processing your request. Please try again."

        return ChatResponse(text=text, events=events)

    # ── Internals ─────────────────────────────────────────────────────────────

    def _build_system(self, ctx: Any) -> str:
        parts = [_SYSTEM_TEMPLATE]
        if ctx:
            if ctx.categories:
                parts.append(f"User's event interests: {', '.join(ctx.categories)}.")
            if ctx.vibe and ctx.vibe != "any":
                parts.append(f"Preferred event vibe: {ctx.vibe}.")
            if ctx.city:
                parts.append(f"User is based in {ctx.city} — prefer events there.")
            if ctx.budget_max is not None:
                if ctx.budget_max == 0:
                    parts.append("User wants free events only.")
                else:
                    parts.append(f"User's budget: up to ₹{ctx.budget_max // 100} per ticket.")
        return " ".join(parts)

    async def _run_search(self, args: dict[str, Any], ctx: Any) -> list[ChatEventResult]:
        lat = args.get("lat") or (ctx.lat if ctx else None)
        lng = args.get("lng") or (ctx.lng if ctx else None)
        city = args.get("city") or (ctx.city if ctx else None)

        # Use city as query fallback if model omitted the query field
        query = args.get("query") or (f"events in {city}" if city else "events")
        req = SearchRequest(
            query=query,
            top_k=args.get("top_k", 6),
            filters=SearchFilters(city=city, status="PUBLISHED"),
            latitude=lat,
            longitude=lng,
        )
        try:
            resp = await self._search.search(req)
            return [
                ChatEventResult(
                    id=r.id,
                    title=r.title,
                    city=r.city,
                    venue=r.venue,
                    start_at=r.start_at,
                    end_at=r.end_at,
                    price_cents=r.price_cents,
                    currency=r.currency,
                    banner_url=r.banner_url,
                    category=r.category,
                    score=r.score,
                    ai_explanation=r.ai_explanation,
                    ticket_types=r.ticket_types,
                    organizer_id=r.organizer_id,
                    status=r.status,
                )
                for r in resp.results[:6]
            ]
        except Exception as exc:
            logger.warning("search inside chat failed: %s", exc)
            return []
