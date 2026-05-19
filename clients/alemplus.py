import asyncio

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
            timeout=60.0,
        )
        self._llm_client = httpx.AsyncClient(
            base_url=settings.alemplus_base_url,
            headers={"Authorization": f"Bearer {llm_key}"},
            timeout=60.0,
        )
        self._embedder_model = settings.alemplus_embedder_model
        self._llm_model = settings.alemplus_llm_model

    async def _embed_one(self, text: str, attempts: int = 3) -> list[float]:
        last_exc: Exception | None = None
        for i in range(attempts):
            try:
                r = await self._embedder_client.post(
                    "/embeddings",
                    json={"input": text, "model": self._embedder_model},
                )
                r.raise_for_status()
                return r.json()["data"][0]["embedding"]
            except (httpx.TimeoutException, httpx.TransportError) as e:
                last_exc = e
                await asyncio.sleep(0.5 * (i + 1))
        raise last_exc  # type: ignore[misc]

    async def embed(self, texts: list[str]) -> list[list[float]]:
        # AlemPlus LiteLLM proxy rejects list input — call one at a time.
        return [await self._embed_one(t) for t in texts]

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
