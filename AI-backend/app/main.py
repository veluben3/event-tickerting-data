import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routes import build_router
from app.clients.event_backend import EventBackendClient
from app.core.config import get_settings
from app.services.embedder import build_embeddings
from app.services.image_gen_service import ImageGenService
from app.services.ingestion_service import IngestionService
from app.services.search_service import SearchService
from app.services.vector_store import VectorStoreFactory

logger = logging.getLogger(__name__)


def _make_lifespan(
    ingestion_service: IngestionService,
    vector_store_factory: VectorStoreFactory,
    settings_obj,
):
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        # Ensure the Qdrant collection exists before any request can hit it —
        # even when the Node backend is down and there are no events to index.
        try:
            vector_store_factory.ensure_collection()
            logger.info(
                "Qdrant collection '%s' ready (dim=%d)",
                settings_obj.qdrant_collection,
                settings_obj.embedding_vector_size,
            )
        except Exception:
            logger.error("Failed to ensure Qdrant collection — search will fail", exc_info=True)

        # Sync all published events from the Node backend on startup so Qdrant
        # is never empty after a restart, even if events were created while this
        # service was down.
        client = EventBackendClient(settings_obj.event_backend_url)
        try:
            events = await client.list_published_events()
            if events:
                count = ingestion_service.upsert_events(events)
                logger.info("Startup sync: indexed %d events into Qdrant", count)
            else:
                logger.info("Startup sync: no published events found (backend may be unavailable)")
        except Exception:
            logger.warning("Startup sync failed — search will work once events are indexed", exc_info=True)

        yield

    return lifespan


def create_app() -> FastAPI:
    settings = get_settings()
    embeddings = build_embeddings(settings)
    vector_store_factory = VectorStoreFactory(settings, embeddings)
    ingestion_service = IngestionService(vector_store_factory)
    search_service = SearchService(settings, vector_store_factory)
    image_gen_service = ImageGenService(settings)   # pipeline loads lazily on first request

    app = FastAPI(
        title="EventHub AI Backend",
        lifespan=_make_lifespan(ingestion_service, vector_store_factory, settings),
    )
    app.include_router(
        build_router(
            ingestion_service=ingestion_service,
            search_service=search_service,
            image_gen_service=image_gen_service,
        )
    )
    return app


app = create_app()
