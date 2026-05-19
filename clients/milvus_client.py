from pymilvus import MilvusClient as _MilvusClient, DataType
from config import get_settings

COLLECTION_NAME = "attack_patterns"
VECTOR_DIM = 1024


class MilvusClient:
    def __init__(self):
        settings = get_settings()
        kwargs = {"uri": settings.milvus_uri}
        if settings.milvus_user and settings.milvus_password:
            kwargs["user"] = settings.milvus_user
            kwargs["password"] = settings.milvus_password
        elif settings.milvus_token:
            kwargs["token"] = settings.milvus_token
        self._client = _MilvusClient(**kwargs)

    def ensure_collection(self, dim: int = VECTOR_DIM):
        if self._client.has_collection(COLLECTION_NAME):
            return

        schema = self._client.create_schema(auto_id=False, enable_dynamic_field=True)
        schema.add_field("id", DataType.VARCHAR, max_length=50, is_primary=True)
        schema.add_field("vector", DataType.FLOAT_VECTOR, dim=dim)
        schema.add_field("category", DataType.VARCHAR, max_length=50)
        schema.add_field("language", DataType.VARCHAR, max_length=20)
        schema.add_field("severity", DataType.VARCHAR, max_length=20)
        schema.add_field("name", DataType.VARCHAR, max_length=255)

        index_params = self._client.prepare_index_params()
        index_params.add_index(
            field_name="vector",
            index_type="HNSW",
            metric_type="COSINE",
            params={"M": 16, "efConstruction": 200},
        )

        self._client.create_collection(
            collection_name=COLLECTION_NAME,
            schema=schema,
            index_params=index_params,
        )

    def upsert_pattern(self, external_id: str, vector: list[float], metadata: dict):
        self._client.upsert(
            collection_name=COLLECTION_NAME,
            data=[{
                "id": external_id,
                "vector": vector,
                "category": metadata.get("category", ""),
                "language": metadata.get("language", ""),
                "severity": metadata.get("severity", ""),
                "name": metadata.get("name", ""),
            }],
        )

    def has_pattern(self, external_id: str) -> bool:
        try:
            result = self._client.get(COLLECTION_NAME, ids=[external_id])
            return len(result) > 0
        except Exception:
            return False

    async def search(self, vector: list[float], top_k: int = 5) -> list[dict]:
        try:
            results = self._client.search(
                collection_name=COLLECTION_NAME,
                data=[vector],
                limit=top_k,
                output_fields=["id", "category", "language", "severity", "name"],
            )
            matches = []
            for hit in results[0]:
                matches.append({
                    "external_id": hit.get("id") or hit.id,
                    "similarity": 1 - hit.get("distance", 1),
                    "name": hit.get("entity", {}).get("name", ""),
                    "category": hit.get("entity", {}).get("category", ""),
                    "severity": hit.get("entity", {}).get("severity", ""),
                })
            return matches
        except Exception:
            return []


_milvus_client: MilvusClient | None = None


def get_milvus_client() -> MilvusClient:
    global _milvus_client
    if _milvus_client is None:
        _milvus_client = MilvusClient()
    return _milvus_client
