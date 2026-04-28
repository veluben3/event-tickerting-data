from fastapi import APIRouter, HTTPException

from app.clients.event_backend import EventBackendClient
from app.core.config import get_settings
from app.models.schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    ImageGenRequest,
    ImageGenResponse,
    SearchRequest,
    SearchResponse,
    SyncResponse,
    UpsertEventsRequest,
    UpsertResponse,
)
from app.services.chat_service import ChatService
from app.services.image_gen_service import ImageGenService
from app.services.ingestion_service import IngestionService
from app.services.search_service import SearchService


def build_router(
    ingestion_service: IngestionService,
    search_service: SearchService,
    image_gen_service: ImageGenService,
) -> APIRouter:
    router = APIRouter()
    settings = get_settings()
    event_backend_client = EventBackendClient(settings.event_backend_url)
    chat_service = ChatService(search_service=search_service, settings=settings)

    @router.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        return HealthResponse(status="ok", app=settings.app_name)

    @router.post("/api/v1/generate-event-image", response_model=ImageGenResponse)
    async def generate_event_image(payload: ImageGenRequest) -> ImageGenResponse:
        try:
            images = await image_gen_service.generate(
                title=payload.title,
                category=payload.category,
                venue=payload.venue,
                city=payload.city,
                start_at=payload.start_at,
                description=payload.description,
                count=payload.count,
                custom_prompt=payload.custom_prompt,
            )
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Image generation failed: {exc}") from exc
        return ImageGenResponse(images=images, count=len(images))

    @router.post("/api/v1/index/upsert", response_model=UpsertResponse)
    async def upsert_events(payload: UpsertEventsRequest) -> UpsertResponse:
        count = ingestion_service.upsert_events(payload.events)
        return UpsertResponse(collection=settings.qdrant_collection, upserted=count)

    @router.post("/api/v1/index/sync", response_model=SyncResponse)
    async def sync_events() -> SyncResponse:
        events = await event_backend_client.list_published_events()
        count = ingestion_service.upsert_events(events)
        return SyncResponse(synced=count, source_url=settings.event_backend_url)

    @router.post("/api/v1/search", response_model=SearchResponse)
    async def semantic_search(payload: SearchRequest) -> SearchResponse:
        return await search_service.search(payload)

    @router.post("/api/v1/chat/message", response_model=ChatResponse)
    async def chat_message(payload: ChatRequest) -> ChatResponse:
        return await chat_service.chat(payload)

    return router
