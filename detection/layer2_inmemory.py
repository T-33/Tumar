import json
import logging
import math
import re
import time
from collections import Counter
from pathlib import Path
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from clients.alemplus import AlemPlusClient

import numpy as np

from .models import LayerHit, LayerResult, LayerVerdict

log = logging.getLogger(__name__)

_PATTERNS_FILE = Path(__file__).parent.parent / "patterns" / "seed_patterns.json"

# Semantic (embedder) index
_MATRIX: np.ndarray | None = None       # shape [N, dim]
_PATTERN_META: list[dict] = []          # parallel list of pattern dicts

# Keyword TF-IDF fallback index (always built locally — no network)
_FALLBACK_MATRIX: np.ndarray | None = None   # shape [N, V]
_FALLBACK_VOCAB: dict[str, int] = {}         # token -> column idx
_FALLBACK_IDF: np.ndarray | None = None      # shape [V]
_FALLBACK_TEXTS: list[str] = []              # raw payloads (for evidence)

# Thresholds
_SEMANTIC_BLOCK = 0.85
_SEMANTIC_SUSPICIOUS = 0.70
# Keyword cosine is noisier than embedding cosine, so use stricter cutoffs
_KEYWORD_BLOCK = 0.55
_KEYWORD_SUSPICIOUS = 0.35

_TOKEN_RE = re.compile(r"[^\W\d_]+", re.UNICODE)


def _tokenize(text: str) -> list[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text or "") if len(t) > 1]


def _build_fallback_index(patterns: list[dict]) -> None:
    global _FALLBACK_MATRIX, _FALLBACK_VOCAB, _FALLBACK_IDF, _FALLBACK_TEXTS

    texts = [p["sample_payload"] for p in patterns]
    _FALLBACK_TEXTS = texts
    docs_tokens = [_tokenize(t) for t in texts]

    vocab: dict[str, int] = {}
    for tokens in docs_tokens:
        for tok in set(tokens):
            if tok not in vocab:
                vocab[tok] = len(vocab)

    n_docs = len(docs_tokens)
    n_terms = len(vocab)
    if n_docs == 0 or n_terms == 0:
        _FALLBACK_MATRIX = None
        _FALLBACK_VOCAB = {}
        _FALLBACK_IDF = None
        return

    df = np.zeros(n_terms, dtype=np.float32)
    for tokens in docs_tokens:
        for tok in set(tokens):
            df[vocab[tok]] += 1.0
    idf = np.log((1.0 + n_docs) / (1.0 + df)) + 1.0

    matrix = np.zeros((n_docs, n_terms), dtype=np.float32)
    for i, tokens in enumerate(docs_tokens):
        counts = Counter(tokens)
        for tok, c in counts.items():
            matrix[i, vocab[tok]] = c * idf[vocab[tok]]
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    norms = np.where(norms == 0, 1, norms)
    matrix = matrix / norms

    _FALLBACK_MATRIX = matrix
    _FALLBACK_VOCAB = vocab
    _FALLBACK_IDF = idf
    log.info(f"Layer 2 keyword fallback ready: {n_docs} patterns, vocab={n_terms}")


def _vectorize_query(text: str) -> np.ndarray | None:
    if _FALLBACK_MATRIX is None or _FALLBACK_IDF is None or not _FALLBACK_VOCAB:
        return None
    tokens = _tokenize(text)
    if not tokens:
        return None
    vec = np.zeros(len(_FALLBACK_VOCAB), dtype=np.float32)
    counts = Counter(tokens)
    for tok, c in counts.items():
        idx = _FALLBACK_VOCAB.get(tok)
        if idx is not None:
            vec[idx] = c * _FALLBACK_IDF[idx]
    norm = float(np.linalg.norm(vec))
    if norm == 0:
        return None
    return vec / norm


async def init_inmemory(alemplus_client: "AlemPlusClient | None") -> bool:
    """Initialise the in-memory Layer 2 index.

    Always builds the local keyword/TF-IDF fallback (no network). Additionally
    tries to build the semantic embedder matrix if a client is available and
    the embedder responds. Returns True when at least the fallback is ready.
    """
    global _MATRIX, _PATTERN_META
    try:
        with open(_PATTERNS_FILE) as f:
            patterns = json.load(f)
    except Exception as e:
        log.warning(f"Could not load seed patterns: {e}")
        return False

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

    # Always build keyword fallback — it has zero external deps.
    try:
        _build_fallback_index(patterns)
    except Exception as e:
        log.warning(f"Layer 2 keyword fallback build failed: {e}")

    # Try semantic embedder index too.
    if alemplus_client is not None:
        try:
            texts = [p["sample_payload"] for p in patterns]
            batch_size = 10
            all_vectors: list[list[float]] = []
            for i in range(0, len(texts), batch_size):
                batch = texts[i:i + batch_size]
                vecs = await alemplus_client.embed(batch)
                all_vectors.extend(vecs)
            if all_vectors:
                matrix = np.array(all_vectors, dtype=np.float32)
                norms = np.linalg.norm(matrix, axis=1, keepdims=True)
                norms = np.where(norms == 0, 1, norms)
                _MATRIX = matrix / norms
                log.info(f"Layer 2 semantic embedder ready: {len(_PATTERN_META)} patterns, dim={_MATRIX.shape[1]}")
            else:
                log.warning("Embedder returned no vectors — using keyword fallback only.")
        except Exception as e:
            log.warning(f"Layer 2 embedder init failed ({e}); using keyword fallback only.")

    return _FALLBACK_MATRIX is not None or _MATRIX is not None


def is_ready() -> bool:
    """True if any in-memory index (semantic OR keyword fallback) is available."""
    return _MATRIX is not None or _FALLBACK_MATRIX is not None


def _score_with_matrix(matrix: np.ndarray, query: np.ndarray, block_thr: float, susp_thr: float, mode: str, top_k: int) -> tuple[LayerVerdict, list[LayerHit]]:
    scores = (matrix @ query).tolist()
    top_indices = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:top_k]

    verdict = LayerVerdict.PASS
    hits: list[LayerHit] = []
    for idx in top_indices:
        similarity = float(scores[idx])
        meta = _PATTERN_META[idx] if idx < len(_PATTERN_META) else {}
        if similarity >= block_thr:
            verdict = LayerVerdict.BLOCK
            hits.append(LayerHit(
                type="semantic_match",
                evidence=f"{meta.get('name', 'pattern')} (sim={similarity:.3f}, {mode})",
                score=similarity,
                metadata={**meta, "similarity": similarity, "mode": mode},
            ))
        elif similarity >= susp_thr:
            if verdict != LayerVerdict.BLOCK:
                verdict = LayerVerdict.SUSPICIOUS
            hits.append(LayerHit(
                type="semantic_suspicious",
                evidence=f"{meta.get('name', 'pattern')} (sim={similarity:.3f}, {mode})",
                score=similarity,
                metadata={**meta, "similarity": similarity, "mode": mode},
            ))
    return verdict, hits


async def run_layer2_inmemory(
    text: str,
    alemplus_client: "AlemPlusClient | None",
    top_k: int = 5,
) -> LayerResult:
    t0 = time.perf_counter()

    if _MATRIX is None and _FALLBACK_MATRIX is None:
        latency = (time.perf_counter() - t0) * 1000
        return LayerResult(
            layer=2, name="Semantic(InMem)", verdict=LayerVerdict.PASS,
            hits=[LayerHit(type="inmem_not_ready", evidence="no index loaded", score=0.0)],
            latency_ms=round(latency, 2),
        )

    used_fallback = False

    # Prefer the semantic embedder path.
    if _MATRIX is not None and alemplus_client is not None:
        try:
            vecs = await alemplus_client.embed([text])
            query = np.array(vecs[0], dtype=np.float32)
            norm = np.linalg.norm(query)
            if norm > 0:
                query = query / norm
            verdict, hits = _score_with_matrix(
                _MATRIX, query, _SEMANTIC_BLOCK, _SEMANTIC_SUSPICIOUS, "embedder", top_k,
            )
            latency = (time.perf_counter() - t0) * 1000
            return LayerResult(
                layer=2, name="Semantic(InMem)", verdict=verdict, hits=hits,
                latency_ms=round(latency, 2),
            )
        except Exception as e:
            log.warning(f"Embedder query failed ({e}); using keyword fallback for this request.")
            used_fallback = True

    # Fallback path: local TF-IDF keyword similarity, no network required.
    if _FALLBACK_MATRIX is not None:
        if not used_fallback:
            log.info("Layer 2 semantic embedder unavailable — using local keyword fallback.")
        query = _vectorize_query(text)
        if query is None:
            latency = (time.perf_counter() - t0) * 1000
            return LayerResult(
                layer=2, name="Semantic(InMem)", verdict=LayerVerdict.PASS,
                hits=[LayerHit(type="keyword_empty", evidence="no overlapping tokens", score=0.0)],
                latency_ms=round(latency, 2),
            )
        verdict, hits = _score_with_matrix(
            _FALLBACK_MATRIX, query, _KEYWORD_BLOCK, _KEYWORD_SUSPICIOUS, "keyword_fallback", top_k,
        )
        latency = (time.perf_counter() - t0) * 1000
        return LayerResult(
            layer=2, name="Semantic(InMem,Fallback)", verdict=verdict, hits=hits,
            latency_ms=round(latency, 2),
        )

    latency = (time.perf_counter() - t0) * 1000
    return LayerResult(
        layer=2, name="Semantic(InMem)", verdict=LayerVerdict.PASS,
        hits=[LayerHit(type="inmem_unreachable", evidence="no path available", score=0.0)],
        latency_ms=round(latency, 2),
    )
