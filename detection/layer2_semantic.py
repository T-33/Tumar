import time
import hashlib
from typing import TYPE_CHECKING
from .models import LayerResult, LayerHit, LayerVerdict

if TYPE_CHECKING:
    from clients.alemplus import AlemPlusClient
    from clients.milvus_client import MilvusClient
    import redis.asyncio as aioredis


async def run_layer2(
    text: str,
    alemplus_client: "AlemPlusClient",
    milvus_client: "MilvusClient",
    redis_client: "aioredis.Redis | None" = None,
) -> LayerResult:
    t0 = time.perf_counter()
    hits: list[LayerHit] = []

    text_hash = hashlib.sha256(text.encode()).hexdigest()
    vector = None

    if redis_client:
        cached = await redis_client.get(f"embed:{text_hash}")
        if cached:
            import orjson
            vector = orjson.loads(cached)

    if vector is None:
        try:
            vectors = await alemplus_client.embed([text])
            vector = vectors[0]
            if redis_client and vector:
                import orjson
                await redis_client.setex(f"embed:{text_hash}", 300, orjson.dumps(vector))
        except Exception as e:
            latency = (time.perf_counter() - t0) * 1000
            return LayerResult(
                layer=2, name="Semantic", verdict=LayerVerdict.PASS,
                hits=[LayerHit(type="embedder_error", evidence=str(e)[:80], score=0.0)],
                latency_ms=round(latency, 2),
            )

    try:
        matches = await milvus_client.search(vector, top_k=5)
    except Exception as e:
        latency = (time.perf_counter() - t0) * 1000
        return LayerResult(
            layer=2, name="Semantic", verdict=LayerVerdict.PASS,
            hits=[LayerHit(type="milvus_error", evidence=str(e)[:80], score=0.0)],
            latency_ms=round(latency, 2),
        )

    verdict = LayerVerdict.PASS
    for match in matches:
        similarity = match.get("similarity", 0.0)
        if similarity >= 0.85:
            verdict = LayerVerdict.BLOCK
            hits.append(LayerHit(
                type="semantic_match",
                evidence=f"{match.get('name', 'unknown')} (sim={similarity:.3f})",
                score=similarity,
                metadata=match,
            ))
        elif similarity >= 0.70:
            if verdict != LayerVerdict.BLOCK:
                verdict = LayerVerdict.SUSPICIOUS
            hits.append(LayerHit(
                type="semantic_suspicious",
                evidence=f"{match.get('name', 'unknown')} (sim={similarity:.3f})",
                score=similarity,
                metadata=match,
            ))

    latency = (time.perf_counter() - t0) * 1000
    return LayerResult(layer=2, name="Semantic", verdict=verdict, hits=hits, latency_ms=round(latency, 2))
