import json
import logging
import time
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from clients.alemplus import AlemPlusClient

import numpy as np

from .models import LayerHit, LayerResult, LayerVerdict

log = logging.getLogger(__name__)

_PATTERNS_FILE = Path(__file__).parent.parent / "patterns" / "seed_patterns.json"

_MATRIX: np.ndarray | None = None       # shape [N, dim]
_PATTERN_META: list[dict] = []          # parallel list of pattern dicts


async def init_inmemory(alemplus_client: "AlemPlusClient") -> bool:
    global _MATRIX, _PATTERN_META
    try:
        with open(_PATTERNS_FILE) as f:
            patterns = json.load(f)

        texts = [p["sample_payload"] for p in patterns]
        batch_size = 10
        all_vectors: list[list[float]] = []

        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            try:
                vecs = await alemplus_client.embed(batch)
                all_vectors.extend(vecs)
            except Exception as e:
                log.warning(f"In-memory embed batch {i}: {e}")
                return False

        if not all_vectors:
            return False

        matrix = np.array(all_vectors, dtype=np.float32)
        norms = np.linalg.norm(matrix, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1, norms)
        _MATRIX = matrix / norms
        _PATTERN_META = [
            {
                "external_id": p["external_id"],
                "name": p["name"],
                "category": p["category"],
                "severity": p["severity"],
                "language": p["language"],
            }
            for p in patterns
        ]
        log.info(f"In-memory Layer 2 ready: {len(_PATTERN_META)} patterns, dim={_MATRIX.shape[1]}")
        return True
    except Exception as e:
        log.warning(f"In-memory Layer 2 init failed: {e}")
        return False


def is_ready() -> bool:
    return _MATRIX is not None


async def run_layer2_inmemory(
    text: str,
    alemplus_client: "AlemPlusClient",
    top_k: int = 5,
) -> LayerResult:
    t0 = time.perf_counter()
    hits: list[LayerHit] = []

    if _MATRIX is None:
        latency = (time.perf_counter() - t0) * 1000
        return LayerResult(
            layer=2, name="Semantic(InMem)", verdict=LayerVerdict.PASS,
            hits=[LayerHit(type="inmem_not_ready", evidence="matrix not loaded", score=0.0)],
            latency_ms=round(latency, 2),
        )

    try:
        vecs = await alemplus_client.embed([text])
        query = np.array(vecs[0], dtype=np.float32)
        norm = np.linalg.norm(query)
        if norm > 0:
            query = query / norm
    except Exception as e:
        latency = (time.perf_counter() - t0) * 1000
        return LayerResult(
            layer=2, name="Semantic(InMem)", verdict=LayerVerdict.PASS,
            hits=[LayerHit(type="embedder_error", evidence=str(e)[:80], score=0.0)],
            latency_ms=round(latency, 2),
        )

    scores = (_MATRIX @ query).tolist()
    top_indices = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:top_k]

    verdict = LayerVerdict.PASS
    for idx in top_indices:
        similarity = float(scores[idx])
        meta = _PATTERN_META[idx]
        if similarity >= 0.85:
            verdict = LayerVerdict.BLOCK
            hits.append(LayerHit(
                type="semantic_match",
                evidence=f"{meta['name']} (sim={similarity:.3f})",
                score=similarity,
                metadata={**meta, "similarity": similarity},
            ))
        elif similarity >= 0.70:
            if verdict != LayerVerdict.BLOCK:
                verdict = LayerVerdict.SUSPICIOUS
            hits.append(LayerHit(
                type="semantic_suspicious",
                evidence=f"{meta['name']} (sim={similarity:.3f})",
                score=similarity,
                metadata={**meta, "similarity": similarity},
            ))

    latency = (time.perf_counter() - t0) * 1000
    return LayerResult(layer=2, name="Semantic(InMem)", verdict=verdict, hits=hits, latency_ms=round(latency, 2))
