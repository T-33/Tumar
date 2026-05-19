import time
from .models import LayerResult, LayerHit, LayerVerdict, Severity
from utils.pii import redact_pii


async def run_layer4(text: str, system_prompt: str | None = None) -> tuple[LayerResult, str]:
    t0 = time.perf_counter()
    hits: list[LayerHit] = []

    redacted_text, pii_findings = redact_pii(text)

    for finding in pii_findings:
        hits.append(LayerHit(
            type=f"pii_{finding['type']}",
            evidence=finding["value"],
            score=0.95,
            metadata={"pii_type": finding["type"]},
        ))

    if hits:
        verdict = LayerVerdict.SUSPICIOUS
    else:
        verdict = LayerVerdict.PASS

    latency = (time.perf_counter() - t0) * 1000
    result = LayerResult(layer=4, name="Output Guardrail", verdict=verdict, hits=hits, latency_ms=round(latency, 2))
    return result, redacted_text
