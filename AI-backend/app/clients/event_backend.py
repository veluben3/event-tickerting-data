import logging

import httpx

from app.models.schemas import EventPayload

logger = logging.getLogger(__name__)

_PAGE_SIZE = 100


class EventBackendClient:
    """Thin async HTTP wrapper around the Node event backend."""

    def __init__(self, base_url: str) -> None:
        self._base_url = base_url.rstrip("/")

    async def list_published_events(self) -> list[EventPayload]:
        """Fetch all PUBLISHED events, paginating until exhausted."""
        events: list[EventPayload] = []
        page = 1

        async with httpx.AsyncClient(timeout=30.0) as client:
            while True:
                try:
                    response = await client.get(
                        f"{self._base_url}/events",
                        params={"status": "PUBLISHED", "page": page, "limit": _PAGE_SIZE},
                    )
                    response.raise_for_status()
                    data = response.json()
                except httpx.HTTPError as exc:
                    logger.error("Event backend request failed: %s", exc)
                    break

                # Support both { data: [...] } and bare list responses
                raw = data.get("data") or data.get("events") or (data if isinstance(data, list) else [])

                if not raw:
                    break

                for item in raw:
                    try:
                        events.append(EventPayload.model_validate(item))
                    except Exception:
                        logger.warning("Skipping unparseable event payload", exc_info=True)

                if len(raw) < _PAGE_SIZE:
                    break

                page += 1

        logger.info("Fetched %d published events from backend", len(events))
        return events
