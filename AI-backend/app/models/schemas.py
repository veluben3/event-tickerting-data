from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class TicketTypePayload(BaseModel):
    id: str | None = None
    name: str
    description: str | None = None
    priceCents: int = Field(ge=0)


class EventImagePayload(BaseModel):
    id: str | None = None
    url: str
    position: int = 0


class EventPayload(BaseModel):
    id: str
    title: str
    description: str
    category: str
    venue: str
    addressLine: str | None = None
    city: str
    state: str | None = None
    country: str | None = "IN"
    latitude: float | None = None
    longitude: float | None = None
    startAt: datetime
    endAt: datetime
    priceCents: int = Field(ge=0)
    currency: str = "INR"
    status: str
    organizerId: str | None = None
    capacity: int | None = None
    ticketsSold: int | None = None
    bannerUrl: str | None = None
    images: list[EventImagePayload] = Field(default_factory=list)
    ticketTypes: list[TicketTypePayload] = Field(default_factory=list)


class SearchFilters(BaseModel):
    city: str | None = None
    category: str | None = None
    status: str | None = "PUBLISHED"


class SearchRequest(BaseModel):
    query: str = Field(min_length=1)
    top_k: int | None = Field(default=None, ge=1, le=100)
    filters: SearchFilters | None = None
    latitude: float | None = None
    longitude: float | None = None
    conversation_history: list[str] | None = None


class SearchResult(BaseModel):
    event_id: str
    id: str
    title: str
    description: str
    city: str
    category: str
    venue: str
    address_line: str | None = None
    state: str | None = None
    country: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    start_at: str
    end_at: str
    price_cents: int
    currency: str
    status: str
    banner_url: str | None = None
    image_urls: list[str] = Field(default_factory=list)
    ticket_types: list[dict[str, Any]] = Field(default_factory=list)
    sentiment: str
    category_summary: str
    semantic_tags: list[str] = Field(default_factory=list)
    organizer_id: str | None = None
    score: float
    ai_explanation: str | None = None
    location_context: str | None = None
    metadata: dict[str, Any]
    grade: str | None = None  # "relevant" | "ambiguous" | "irrelevant" (Step 7)


class SearchResponse(BaseModel):
    query: str
    answer: str | None = None
    count: int
    results: list[SearchResult]
    cache_hit: bool = False               # Step 3
    query_intent: str = "event_search"    # Step 4
    answer_quality: str = "good"          # Step 8: "good" | "ambiguous" | "no_results"
    citations: list[str] = Field(default_factory=list)  # Step 10
    output_guard_passed: bool = True      # Step 11


class UpsertEventsRequest(BaseModel):
    events: list[EventPayload]


class UpsertResponse(BaseModel):
    collection: str
    upserted: int


class SyncResponse(BaseModel):
    synced: int
    source_url: str


class HealthResponse(BaseModel):
    status: str
    app: str


# ── Chat ──────────────────────────────────────────────────────────────────────

class ChatMessageInput(BaseModel):
    role: str  # 'user' | 'assistant'
    content: str


class UserContext(BaseModel):
    categories: list[str] = Field(default_factory=list)
    vibe: str | None = None
    budget_max: int | None = None  # cents
    city: str | None = None
    lat: float | None = None
    lng: float | None = None


class ChatRequest(BaseModel):
    messages: list[ChatMessageInput] = Field(min_length=1)
    user_context: UserContext | None = None


class ChatEventResult(BaseModel):
    id: str
    title: str
    city: str
    venue: str
    start_at: str
    end_at: str
    price_cents: int
    currency: str
    banner_url: str | None = None
    category: str
    score: float
    ai_explanation: str | None = None
    ticket_types: list[dict[str, Any]] = Field(default_factory=list)
    organizer_id: str | None = None
    status: str = "PUBLISHED"


class ChatResponse(BaseModel):
    text: str
    events: list[ChatEventResult] = Field(default_factory=list)


# ── Image generation ───────────────────────────────────────────────────────────

class ImageGenRequest(BaseModel):
    title: str = Field(min_length=1)
    category: str = Field(default="OTHER")
    venue: str = Field(default="")
    city: str = Field(default="")
    start_at: str = Field(default="")      # ISO datetime string, e.g. "2026-08-15T19:00"
    description: str = Field(default="")
    count: int = Field(default=4, ge=1, le=4)
    custom_prompt: str | None = Field(
        default=None,
        description="Optional raw prompt from the user. When supplied the LLM rewrites it "
                    "for SD-Turbo instead of deriving the scene from event fields.",
    )


class ImageGenResponse(BaseModel):
    images: list[str]   # base64-encoded PNG strings
    count: int
    prompt_hint: str = ""  # the visual prompt that was used (for debugging)
