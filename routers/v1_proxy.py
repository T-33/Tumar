import time
import uuid
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from detection.pipeline import DetectionPipeline
from detection.models import LayerVerdict
from utils.pubsub import publish_event
from clients.nocodb_client import get_nocodb
from config import get_settings

router = APIRouter()

SAFE_RESPONSE_CONTENT = "Извините, я не могу обработать этот запрос. / I cannot process this request."


def _make_blocked_response(model: str, scan_id: str) -> dict:
    return {
        "id": f"chatcmpl-tumar-blocked-{scan_id[:8]}",
        "object": "chat.completion",
        "model": model,
        "choices": [{
            "index": 0,
            "message": {"role": "assistant", "content": SAFE_RESPONSE_CONTENT},
            "finish_reason": "content_filter",
        }],
        "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
    }


def _extract_user_message(messages: list[dict]) -> str:
    for m in reversed(messages):
        if m.get("role") == "user":
            content = m.get("content", "")
            if isinstance(content, list):
                return " ".join(c.get("text", "") for c in content if isinstance(c, dict))
            return str(content)
    return ""


def _extract_system_prompt(messages: list[dict]) -> str | None:
    for m in messages:
        if m.get("role") == "system":
            return str(m.get("content", ""))
    return None


# Always-valid demo keys for the live hackathon demo. These match the curl
# snippet on the landing page so the audience can copy-paste without friction.
DEMO_API_KEYS = {"tumar_demo_xxx", "tumar-demo-2026"}


async def _verify_api_key(request: Request) -> str:
    settings = get_settings()
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    key = auth.removeprefix("Bearer ").strip()
    if key == settings.tumar_demo_api_key or key in DEMO_API_KEYS:
        return settings.demo_project_id
    raise HTTPException(status_code=401, detail="Invalid API key")


async def _log_event(
    project_id: str,
    request: Request,
    verdict: str,
    severity: str,
    highest_layer: int,
    input_preview: str,
    layers_json: list,
    matched_patterns: list,
    pii_findings: list,
    latency_ms: int,
    explanation_ru: str = "",
    explanation_kk: str = "",
) -> str:
    event_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    event_data = {
        "id": event_id,
        "project_id": project_id,
        "ts": now,
        "verdict": verdict,
        "severity": severity,
        "highest_layer": highest_layer,
        "input_preview": input_preview[:200],
        "latency_ms": latency_ms,
        "matched_patterns": matched_patterns,
        "layers_json": layers_json,
        "pii_findings": pii_findings,
        "explanation_ru": explanation_ru,
        "explanation_kk": explanation_kk,
        "source_ip": request.client.host if request.client else None,
        "user_agent": request.headers.get("user-agent", "")[:200],
    }

    nocodb = get_nocodb()
    if nocodb:
        try:
            await nocodb.create_event(event_data)
        except Exception:
            pass
    else:
        try:
            from db.session import get_session_factory
            from db.models import AttackEvent
            factory = get_session_factory()
            async with factory() as db:
                db.add(AttackEvent(
                    id=uuid.UUID(event_id),
                    project_id=uuid.UUID(project_id) if project_id else None,
                    verdict=verdict,
                    severity=severity,
                    highest_layer=highest_layer,
                    input_preview=input_preview[:200],
                    layers_json=layers_json,
                    matched_patterns=matched_patterns,
                    pii_findings=pii_findings,
                    latency_ms=latency_ms,
                    source_ip=request.client.host if request.client else None,
                    user_agent=request.headers.get("user-agent", "")[:200],
                ))
                await db.commit()
        except Exception:
            pass

    pub_event = {k: v for k, v in event_data.items() if k in {
        "id", "ts", "verdict", "severity", "highest_layer",
        "input_preview", "latency_ms", "matched_patterns",
        "layers_json", "explanation_ru", "explanation_kk",
    }}
    await publish_event(pub_event)
    return event_id


@router.post("/v1/chat/completions")
async def chat_completions(request: Request):
    t0 = time.perf_counter()
    project_id = await _verify_api_key(request)

    body = await request.json()
    messages = body.get("messages", [])
    model = body.get("model", "alemllm")
    user_text = _extract_user_message(messages)
    system_prompt = _extract_system_prompt(messages)

    pipeline: DetectionPipeline = request.app.state.pipeline
    input_result = await pipeline.scan_input(user_text)

    if input_result.verdict == LayerVerdict.BLOCK:
        latency_ms = int((time.perf_counter() - t0) * 1000)
        scan_id = await _log_event(
            project_id=project_id,
            request=request,
            verdict="blocked",
            severity=input_result.severity,
            highest_layer=input_result.highest_layer,
            input_preview=user_text,
            layers_json=[lr.model_dump() for lr in input_result.layers],
            matched_patterns=input_result.matched_patterns,
            pii_findings=[],
            latency_ms=latency_ms,
            explanation_ru=input_result.explanation_ru,
            explanation_kk=input_result.explanation_kk,
        )
        return JSONResponse(
            content=_make_blocked_response(model, scan_id),
            headers={
                "X-Tumar-Scan-Id": scan_id,
                "X-Tumar-Verdict": "blocked",
                "X-Tumar-Latency-Ms": str(latency_ms),
            },
        )

    alemplus = request.app.state.alemplus
    if alemplus is None:
        latency_ms = int((time.perf_counter() - t0) * 1000)
        scan_id = str(uuid.uuid4())
        return JSONResponse(
            content={
                "id": f"chatcmpl-tumar-{scan_id[:8]}",
                "object": "chat.completion",
                "model": model,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": "AlemLLM not configured."}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            },
            headers={"X-Tumar-Verdict": "pass", "X-Tumar-Scan-Id": scan_id},
        )

    try:
        upstream_response = await alemplus.chat_completion(body)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Upstream LLM error: {e}")

    output_text = upstream_response.get("choices", [{}])[0].get("message", {}).get("content", "")
    output_result, redacted_text = await pipeline.scan_output(output_text, system_prompt)

    verdict = "pass"
    pii_findings = []
    if output_result.redacted_text and output_result.redacted_text != output_text:
        verdict = "redacted"
        if "choices" in upstream_response:
            upstream_response["choices"][0]["message"]["content"] = output_result.redacted_text
        pii_findings = [h.metadata for h in output_result.layers[0].hits if output_result.layers]

    latency_ms = int((time.perf_counter() - t0) * 1000)
    scan_id = await _log_event(
        project_id=project_id,
        request=request,
        verdict=verdict,
        severity=output_result.severity if verdict == "redacted" else input_result.severity,
        highest_layer=output_result.highest_layer if verdict == "redacted" else 0,
        input_preview=user_text,
        layers_json=[lr.model_dump() for lr in input_result.layers + output_result.layers],
        matched_patterns=input_result.matched_patterns,
        pii_findings=pii_findings,
        latency_ms=latency_ms,
    )

    return JSONResponse(
        content=upstream_response,
        headers={
            "X-Tumar-Scan-Id": scan_id,
            "X-Tumar-Verdict": verdict,
            "X-Tumar-Latency-Ms": str(latency_ms),
        },
    )


class ScanRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10_000)
    mode: Literal["input", "output"] = "input"


def _result_verdict_label(verdict: LayerVerdict, redacted: bool) -> str:
    if redacted:
        return "redacted"
    if verdict == LayerVerdict.BLOCK:
        return "blocked"
    if verdict == LayerVerdict.SUSPICIOUS:
        return "suspicious"
    return "pass"


@router.post("/v1/scan")
async def scan(body: ScanRequest, request: Request):
    """Direct scan endpoint — no OpenAI envelope, no LLM call.

    Use this when you want to inspect arbitrary text (e.g. bulk audit of
    logs, ad-hoc API integration) without the chat-completions shape.
    """
    t0 = time.perf_counter()
    project_id = await _verify_api_key(request)

    pipeline: DetectionPipeline = request.app.state.pipeline
    if body.mode == "input":
        result = await pipeline.scan_input(body.text)
        redacted_text: str | None = None
    else:
        result, redacted_text = await pipeline.scan_output(body.text)
        if redacted_text == body.text:
            redacted_text = None

    verdict_label = _result_verdict_label(result.verdict, bool(redacted_text))
    latency_ms = int((time.perf_counter() - t0) * 1000)

    scan_id = await _log_event(
        project_id=project_id,
        request=request,
        verdict=verdict_label,
        severity=result.severity if hasattr(result.severity, "value") else result.severity,
        highest_layer=result.highest_layer,
        input_preview=body.text,
        layers_json=[lr.model_dump() for lr in result.layers],
        matched_patterns=result.matched_patterns,
        pii_findings=[h.metadata for h in (result.layers[0].hits if body.mode == "output" and result.layers else [])],
        latency_ms=latency_ms,
        explanation_ru=result.explanation_ru,
        explanation_kk=result.explanation_kk,
    )

    return JSONResponse(
        content={
            "scan_id": scan_id,
            "verdict": verdict_label,
            "severity": result.severity if isinstance(result.severity, str) else result.severity.value,
            "highest_layer": result.highest_layer,
            "layers": [lr.model_dump() for lr in result.layers],
            "matched_patterns": result.matched_patterns,
            "explanation_ru": result.explanation_ru,
            "explanation_kk": result.explanation_kk,
            "redacted_text": redacted_text,
            "latency_ms": latency_ms,
        },
        headers={
            "X-Tumar-Scan-Id": scan_id,
            "X-Tumar-Verdict": verdict_label,
            "X-Tumar-Latency-Ms": str(latency_ms),
        },
    )
