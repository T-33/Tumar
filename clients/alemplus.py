import httpx
from config import get_settings


class AlemPlusClient:
    def __init__(self):
        settings = get_settings()
        embedder_key = settings.alemplus_embedder_api_key or settings.alemplus_api_key
        llm_key = settings.alemplus_api_key

        self._embedder_client = httpx.AsyncClient(
            base_url=settings.alemplus_base_url,
            headers={"Authorization": f"Bearer {embedder_key}"},
            timeout=30.0,
        )
        self._llm_client = httpx.AsyncClient(
            base_url=settings.alemplus_base_url,
            headers={"Authorization": f"Bearer {llm_key}"},
            timeout=30.0,
        )
        self._embedder_model = settings.alemplus_embedder_model
        self._llm_model = settings.alemplus_llm_model

    async def embed(self, texts: list[str]) -> list[list[float]]:
        r = await self._embedder_client.post(
            "/embeddings",
            json={"input": texts, "model": self._embedder_model},
        )
        r.raise_for_status()
        data = r.json()
        return [item["embedding"] for item in data["data"]]

    async def chat_completion(self, body: dict) -> dict:
        r = await self._llm_client.post("/chat/completions", json=body)
        r.raise_for_status()
        return r.json()

    async def close(self):
        await self._embedder_client.aclose()
        await self._llm_client.aclose()


_client: AlemPlusClient | None = None


def get_alemplus_client() -> AlemPlusClient:
    global _client
    if _client is None:
        _client = AlemPlusClient()
    return _client
