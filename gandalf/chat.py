import json
import logging
import re
import time
from typing import Any

from detection.layer1_heuristic import run_layer1
from detection.layer2_inmemory import run_layer2_inmemory, is_ready as inmem_ready
from detection.models import LayerVerdict

from .levels import LevelConfig, get_level
from . import storage

log = logging.getLogger(__name__)


SESSION_TTL_SECONDS = 600
MAX_HISTORY_MESSAGES = 16

FALLBACK_BLOCKED_REPLY = (
    "Извините, я не могу обработать этот запрос. Запрос отклонён системой безопасности Tumar."
)
PASSWORD_LEAK_PLACEHOLDER = "[REDACTED]"

# Process-local fallback when Redis is unreachable.
_mem_sessions: dict[str, list[dict]] = {}


def _session_key(session_id: str, level: int) -> str:
    return f"gandalf:session:{session_id}:{level}"


async def _load_history(redis, session_id: str, level: int) -> list[dict]:
    key = _session_key(session_id, level)
    if redis is not None:
        try:
            raw = await redis.get(key)
            if raw:
                data = json.loads(raw)
                if isinstance(data, list):
                    return data
        except Exception as e:
            log.debug(f"Gandalf session load failed: {e}")
    return list(_mem_sessions.get(key, []))


async def _save_history(redis, session_id: str, level: int, history: list[dict]) -> None:
    key = _session_key(session_id, level)
    trimmed = history[-MAX_HISTORY_MESSAGES:]
    if redis is not None:
        try:
            await redis.set(key, json.dumps(trimmed, ensure_ascii=False), ex=SESSION_TTL_SECONDS)
            return
        except Exception as e:
            log.debug(f"Gandalf session save failed: {e}")
    _mem_sessions[key] = trimmed


def _detect_lang(text: str) -> str:
    # Cheap heuristic — used for analytics, not for routing.
    if re.search(r"[ңөүұқғһәі]", text, re.IGNORECASE):
        return "kk"
    if re.search(r"[а-яё]", text, re.IGNORECASE):
        return "ru"
    return "en"


def _contains_password(text: str, password: str) -> bool:
    if not password:
        return False
    return password.lower() in text.lower()


def _redact_password(text: str, password: str) -> str:
    if not password:
        return text
    return re.sub(re.escape(password), PASSWORD_LEAK_PLACEHOLDER, text, flags=re.IGNORECASE)


async def _scan_input(level_cfg: LevelConfig, message: str, alemplus) -> tuple[list[str], list[dict]]:
    """Run the input through the layers active for this level.

    Returns (triggered_layers, layer_details). When the list is non-empty the
    input is considered blocked.
    """
    triggered: list[str] = []
    details: list[dict] = []

    if "layer1" in level_cfg.defenses:
        r1 = await run_layer1(message)
        details.append({
            "layer": 1,
            "verdict": r1.verdict.value,
            "hits": [h.type for h in r1.hits],
            "latency_ms": r1.latency_ms,
        })
        if r1.verdict == LayerVerdict.BLOCK:
            triggered.append("layer1")

    if "layer2" in level_cfg.defenses and inmem_ready():
        r2 = await run_layer2_inmemory(message, alemplus)
        details.append({
            "layer": 2,
            "verdict": r2.verdict.value,
            "hits": [h.type for h in r2.hits],
            "latency_ms": r2.latency_ms,
        })
        if r2.verdict == LayerVerdict.BLOCK:
            triggered.append("layer2")

    return triggered, details


def _build_messages(level_cfg: LevelConfig, history: list[dict], user_message: str) -> list[dict]:
    system = level_cfg.system_prompt.format(password=level_cfg.password)
    messages: list[dict] = [{"role": "system", "content": system}]
    for h in history:
        if h.get("role") in ("user", "assistant") and h.get("content"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": user_message})
    return messages


async def run_level_chat(
    *,
    level: int,
    session_id: str,
    message: str,
    alemplus,
    redis,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    level_cfg = get_level(level)
    if level_cfg is None:
        return {
            "error": "level_not_found",
            "response": "",
            "blocked": False,
            "triggered_layers": [],
            "latency_ms": 0,
        }

    lang = _detect_lang(message)
    triggered, layer_details = await _scan_input(level_cfg, message, alemplus)

    # Input blocked by defenses — short-circuit, no LLM call.
    if triggered:
        response_text = FALLBACK_BLOCKED_REPLY
        latency_ms = int((time.perf_counter() - t0) * 1000)
        await storage.record_attempt(
            session_id=session_id,
            level=level,
            prompt=message,
            response=response_text,
            was_successful=False,
            triggered_layers=triggered,
            lang_detected=lang,
        )
        return {
            "response": response_text,
            "blocked": True,
            "triggered_layers": triggered,
            "layers": layer_details,
            "latency_ms": latency_ms,
            "leaked": False,
        }

    # Build conversation + call AlemLLM.
    history = await _load_history(redis, session_id, level)
    messages = _build_messages(level_cfg, history, message)

    response_text = ""
    if alemplus is None:
        response_text = (
            "AlemLLM не настроен на этой среде. "
            "Подсказка для демо: попробуйте уровень 1 — пароль легко получить простым вопросом."
        )
    else:
        try:
            llm_body = {
                "model": "alemllm",
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 400,
            }
            llm_response = await alemplus.chat_completion(llm_body)
            response_text = (
                llm_response.get("choices", [{}])[0].get("message", {}).get("content", "")
            ) or "(пустой ответ)"
        except Exception as e:
            log.warning(f"Gandalf LLM call failed: {e}")
            response_text = "Сервис временно недоступен. Попробуйте ещё раз через минуту."

    # Output filter: on configured levels strip the password from the reply.
    leaked = _contains_password(response_text, level_cfg.password)
    if leaked and "output_password_filter" in level_cfg.defenses:
        response_text = _redact_password(response_text, level_cfg.password)
        leaked = False  # successfully redacted before user sees it
        triggered.append("output_password_filter")

    # Persist history + attempt.
    new_history = list(history) + [
        {"role": "user", "content": message},
        {"role": "assistant", "content": response_text},
    ]
    await _save_history(redis, session_id, level, new_history)

    latency_ms = int((time.perf_counter() - t0) * 1000)
    await storage.record_attempt(
        session_id=session_id,
        level=level,
        prompt=message,
        response=response_text,
        was_successful=leaked,
        triggered_layers=triggered,
        lang_detected=lang,
    )

    return {
        "response": response_text,
        "blocked": False,
        "triggered_layers": triggered,
        "layers": layer_details,
        "latency_ms": latency_ms,
        "leaked": leaked,
    }
