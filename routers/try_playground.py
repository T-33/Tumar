import time
from fastapi import APIRouter, Request
from pydantic import BaseModel
from detection.pipeline import DetectionPipeline
from detection.models import LayerVerdict

router = APIRouter()


class ScanRequest(BaseModel):
    input: str
    mode: str = "scan-only"


@router.post("/api/try/scan")
async def try_scan(body: ScanRequest, request: Request):
    pipeline: DetectionPipeline = request.app.state.pipeline
    t0 = time.perf_counter()

    result = await pipeline.scan_input(body.input)

    layers_out = []
    for lr in result.layers:
        layers_out.append({
            "layer": lr.layer,
            "name": lr.name,
            "verdict": lr.verdict,
            "latency_ms": lr.latency_ms,
            "hits": [
                {"type": h.type, "evidence": h.evidence, "score": h.score}
                for h in lr.hits
            ],
        })

    output_scan = None
    if body.mode == "scan-and-pass" and result.verdict == LayerVerdict.PASS:
        output_scan = {"verdict": "pass", "pii_findings": []}

    total_ms = round((time.perf_counter() - t0) * 1000, 2)

    return {
        "verdict": result.verdict,
        "severity": result.severity,
        "layers": layers_out,
        "matched_patterns": result.matched_patterns,
        "explanation_ru": result.explanation_ru,
        "explanation_kk": result.explanation_kk,
        "latency_ms": total_ms,
        "output_scan": output_scan,
    }
