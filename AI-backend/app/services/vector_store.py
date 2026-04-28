import logging
from dataclasses import dataclass, field

from qdrant_client import QdrantClient
from qdrant_client.http.models import Distance, Filter, PayloadSchemaType, PointStruct, VectorParams

from app.core.config import Settings
from app.services.embedder import EmbeddingsProvider

logger = logging.getLogger(__name__)

# Metadata fields used in search filters — indexed for O(1) lookup instead of full scan
_KEYWORD_INDEXES = ["metadata.status", "metadata.city", "metadata.category"]


@dataclass
class EventDocument:
    """Mimics langchain Document enough to keep search_service.py working."""

    page_content: str
    metadata: dict = field(default_factory=dict)


class VectorStore:
    """Thin wrapper around QdrantClient that speaks EventDocument."""

    def __init__(
        self,
        client: QdrantClient,
        collection: str,
        embeddings: EmbeddingsProvider,
    ) -> None:
        self.client = client
        self.collection = collection
        self.embeddings = embeddings  # needed by semantic cache

    def similarity_search_with_score(
        self,
        query: str,
        k: int,
        filter: Filter | None = None,
    ) -> list[tuple[EventDocument, float]]:
        vector = self.embeddings.embed_query(query)
        # qdrant-client ≥ 1.7 uses query_points(); .search() was removed in 1.13+
        response = self.client.query_points(
            collection_name=self.collection,
            query=vector,
            query_filter=filter,
            limit=k,
            with_payload=True,
        )
        return [
            (
                EventDocument(
                    page_content=hit.payload.get("page_content", ""),
                    metadata=hit.payload.get("metadata", hit.payload),
                ),
                hit.score,
            )
            for hit in response.points
        ]

    def add_documents(self, documents: list[EventDocument], ids: list[str]) -> None:
        texts = [d.page_content for d in documents]
        vectors = self.embeddings.embed_documents(texts)
        points = [
            PointStruct(
                id=doc_id,
                vector=vector,
                payload={
                    "page_content": doc.page_content,
                    # Store metadata as a nested dict — Qdrant supports dot-notation
                    # filters on nested keys (e.g. metadata.status, metadata.city).
                    "metadata": doc.metadata,
                },
            )
            for doc_id, doc, vector in zip(ids, documents, vectors)
        ]
        self.client.upsert(collection_name=self.collection, points=points)


class VectorStoreFactory:
    def __init__(self, settings: Settings, embeddings: EmbeddingsProvider) -> None:
        self.settings = settings
        self.embeddings = embeddings
        self.client = self._build_client()

    def _build_client(self) -> QdrantClient:
        if self.settings.qdrant_url:
            return QdrantClient(
                url=self.settings.qdrant_url,
                api_key=self.settings.qdrant_api_key,
            )
        return QdrantClient(path=str(self.settings.qdrant_local_path))

    def _create_payload_indexes(self) -> None:
        for field_name in _KEYWORD_INDEXES:
            try:
                self.client.create_payload_index(
                    collection_name=self.settings.qdrant_collection,
                    field_name=field_name,
                    field_schema=PayloadSchemaType.KEYWORD,
                )
            except Exception:
                # Index already exists or unsupported — not fatal
                pass

    def ensure_collection(self, force_recreate: bool = False) -> None:
        collections = self.client.get_collections().collections
        exists = any(c.name == self.settings.qdrant_collection for c in collections)

        if exists and force_recreate:
            self.client.delete_collection(collection_name=self.settings.qdrant_collection)
            exists = False

        if not exists:
            self.client.create_collection(
                collection_name=self.settings.qdrant_collection,
                vectors_config=VectorParams(
                    size=self.settings.embedding_vector_size,
                    distance=Distance.COSINE,
                ),
            )
            logger.info(
                "Created Qdrant collection '%s' (dim=%d)",
                self.settings.qdrant_collection,
                self.settings.embedding_vector_size,
            )

        self._create_payload_indexes()

    def build(self) -> VectorStore:
        try:
            self.ensure_collection()
            return VectorStore(
                client=self.client,
                collection=self.settings.qdrant_collection,
                embeddings=self.embeddings,
            )
        except Exception as e:
            if "dimensions" in str(e).lower() or "size" in str(e).lower():
                logger.warning("Dimension mismatch detected — recreating collection")
                self.ensure_collection(force_recreate=True)
                return VectorStore(
                    client=self.client,
                    collection=self.settings.qdrant_collection,
                    embeddings=self.embeddings,
                )
            raise
