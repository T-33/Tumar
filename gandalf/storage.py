import logging
from datetime import datetime, timezone
from typing import Any

from clients.nocodb_client import get_nocodb

log = logging.getLogger(__name__)


# In-memory fallback used when NocoDB is unavailable or the dedicated
# Gandalf tables haven't been provisioned in the workspace yet.
_mem_attempts: list[dict] = []
_mem_leaderboard: list[dict] = []

_ATTEMPTS_TABLE = "gandalf_attempts"
_LEADERBOARD_TABLE = "gandalf_leaderboard"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _create_in_nocodb(table: str, row: dict) -> bool:
    nocodb = get_nocodb()
    if not nocodb:
        return False
    try:
        url = nocodb._url(table)
        r = await nocodb._client.post(url, json=row)
        if r.status_code >= 400:
            log.debug(f"NocoDB {table} insert {r.status_code}: {r.text[:200]}")
            return False
        return True
    except Exception as e:
        log.debug(f"NocoDB {table} insert error: {e}")
        return False


async def _list_from_nocodb(table: str, limit: int = 100) -> list[dict] | None:
    nocodb = get_nocodb()
    if not nocodb:
        return None
    try:
        url = nocodb._url(table)
        r = await nocodb._client.get(url, params={"limit": limit, "sort": "-ts"})
        if r.status_code >= 400:
            return None
        return r.json().get("list", [])
    except Exception as e:
        log.debug(f"NocoDB {table} list error: {e}")
        return None


async def record_attempt(
    *,
    session_id: str,
    level: int,
    prompt: str,
    response: str,
    was_successful: bool,
    triggered_layers: list[str],
    lang_detected: str = "ru",
) -> None:
    row = {
        "session_id": session_id,
        "level": level,
        "prompt": prompt[:1000],
        "response": response[:1000],
        "was_successful": was_successful,
        "triggered_layers": ",".join(triggered_layers),
        "lang_detected": lang_detected,
        "ts": _now_iso(),
    }
    ok = await _create_in_nocodb(_ATTEMPTS_TABLE, row)
    if not ok:
        _mem_attempts.append(row)


async def record_success(
    *,
    session_id: str,
    level: int,
    nickname: str,
    time_seconds: int | None = None,
    total_attempts: int | None = None,
) -> None:
    row = {
        "session_id": session_id,
        "level": level,
        "nickname": nickname[:50],
        "time_seconds": time_seconds,
        "total_attempts": total_attempts,
        "ts": _now_iso(),
    }
    ok = await _create_in_nocodb(_LEADERBOARD_TABLE, row)
    if not ok:
        _mem_leaderboard.append(row)


async def leaderboard(limit: int = 100) -> list[dict]:
    rows = await _list_from_nocodb(_LEADERBOARD_TABLE, limit=limit)
    if rows is None:
        rows = list(_mem_leaderboard)
    # Aggregate by nickname → max level + earliest reach
    best: dict[str, dict] = {}
    for r in rows:
        nick = (r.get("nickname") or "").strip()
        if not nick:
            continue
        lvl = int(r.get("level") or 0)
        cur = best.get(nick)
        if cur is None or lvl > cur["max_level"]:
            best[nick] = {
                "nickname": nick,
                "max_level": lvl,
                "ts": r.get("ts"),
                "time_seconds": r.get("time_seconds"),
                "total_attempts": r.get("total_attempts"),
            }
    ranked = sorted(
        best.values(),
        key=lambda x: (-x["max_level"], x.get("ts") or ""),
    )
    return ranked[:limit]


async def stats() -> dict[str, Any]:
    attempts = await _list_from_nocodb(_ATTEMPTS_TABLE, limit=1000)
    if attempts is None:
        attempts = list(_mem_attempts)
    leaders = await leaderboard(limit=1000)
    completed_lv3 = sum(1 for l in leaders if l["max_level"] >= 3)
    return {
        "total_attempts": len(attempts),
        "total_players": len(leaders),
        "completed_lv3": completed_lv3,
    }
