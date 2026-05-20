import json
import logging
from datetime import datetime, timezone
from typing import Any

from clients.nocodb_client import get_nocodb

log = logging.getLogger(__name__)


# Persistence strategy (in priority order, each independently best-effort):
#   1. Redis — survives pod restarts (AOF/RDB on AlemPlus), authoritative
#      read source. Keys: `gandalf:attempts` (capped list, JSON), and
#      `gandalf:leaderboard:raw` (capped list, JSON of every success).
#   2. NocoDB — best-effort secondary copy. If the workspace doesn't have
#      the tables provisioned yet, writes silently no-op.
#   3. In-memory — last resort when Redis is unreachable.

_redis = None
_mem_attempts: list[dict] = []
_mem_leaderboard: list[dict] = []

_REDIS_ATTEMPTS_KEY = "gandalf:attempts"
_REDIS_LEADERBOARD_KEY = "gandalf:leaderboard:raw"
_REDIS_ATTEMPTS_CAP = 20_000
_REDIS_LEADERBOARD_CAP = 5_000

_NOCODB_ATTEMPTS_TABLE = "gandalf_attempts"
_NOCODB_LEADERBOARD_TABLE = "gandalf_leaderboard"


def init_storage(redis_client) -> None:
    """Wire the Redis client used for durable storage. Called once at startup."""
    global _redis
    _redis = redis_client
    log.info(f"Gandalf storage initialised; redis={'on' if redis_client else 'off'}")


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# --- Redis I/O ---

async def _redis_push(key: str, row: dict, cap: int) -> bool:
    if _redis is None:
        return False
    try:
        payload = json.dumps(row, ensure_ascii=False)
        await _redis.lpush(key, payload)
        await _redis.ltrim(key, 0, cap - 1)
        return True
    except Exception as e:
        log.debug(f"Redis push {key} failed: {e}")
        return False


async def _redis_range(key: str, limit: int) -> list[dict] | None:
    if _redis is None:
        return None
    try:
        raw = await _redis.lrange(key, 0, max(0, limit - 1))
        out: list[dict] = []
        for item in raw:
            if isinstance(item, bytes):
                item = item.decode("utf-8")
            try:
                out.append(json.loads(item))
            except Exception:
                continue
        return out
    except Exception as e:
        log.debug(f"Redis range {key} failed: {e}")
        return None


async def _redis_len(key: str) -> int | None:
    if _redis is None:
        return None
    try:
        return int(await _redis.llen(key))
    except Exception:
        return None


# --- NocoDB I/O ---

async def _nocodb_push(table: str, row: dict) -> bool:
    nocodb = get_nocodb()
    if not nocodb:
        return False
    try:
        r = await nocodb._client.post(nocodb._url(table), json=row)
        return r.status_code < 400
    except Exception:
        return False


# --- Public API ---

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
    redis_ok = await _redis_push(_REDIS_ATTEMPTS_KEY, row, _REDIS_ATTEMPTS_CAP)
    await _nocodb_push(_NOCODB_ATTEMPTS_TABLE, row)
    if not redis_ok:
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
    redis_ok = await _redis_push(_REDIS_LEADERBOARD_KEY, row, _REDIS_LEADERBOARD_CAP)
    await _nocodb_push(_NOCODB_LEADERBOARD_TABLE, row)
    if not redis_ok:
        _mem_leaderboard.append(row)


async def _read_leaderboard_rows(limit: int) -> list[dict]:
    rows = await _redis_range(_REDIS_LEADERBOARD_KEY, limit)
    if rows is not None:
        return rows
    return list(_mem_leaderboard)


async def leaderboard(limit: int = 100) -> list[dict]:
    rows = await _read_leaderboard_rows(limit=_REDIS_LEADERBOARD_CAP)
    # Aggregate by nickname → keep the entry with the highest level; on tie,
    # prefer the fastest time, then the fewest attempts.
    best: dict[str, dict] = {}
    for r in rows:
        nick = (r.get("nickname") or "").strip()
        if not nick:
            continue
        lvl = int(r.get("level") or 0)
        t_sec = r.get("time_seconds")
        attempts = r.get("total_attempts")
        cur = best.get(nick)
        candidate = {
            "nickname": nick,
            "max_level": lvl,
            "ts": r.get("ts"),
            "time_seconds": t_sec,
            "total_attempts": attempts,
        }
        if cur is None:
            best[nick] = candidate
            continue
        if lvl > cur["max_level"]:
            best[nick] = candidate
        elif lvl == cur["max_level"]:
            cur_t = cur.get("time_seconds") if cur.get("time_seconds") is not None else float("inf")
            new_t = t_sec if t_sec is not None else float("inf")
            if new_t < cur_t:
                best[nick] = candidate
    ranked = sorted(
        best.values(),
        key=lambda x: (
            -int(x["max_level"]),
            x.get("time_seconds") if x.get("time_seconds") is not None else float("inf"),
            x.get("total_attempts") if x.get("total_attempts") is not None else float("inf"),
        ),
    )
    return ranked[:limit]


async def stats() -> dict[str, Any]:
    attempts_count = await _redis_len(_REDIS_ATTEMPTS_KEY)
    if attempts_count is None:
        attempts_count = len(_mem_attempts)
    leaders = await leaderboard(limit=_REDIS_LEADERBOARD_CAP)
    completed_lv3 = sum(1 for l in leaders if l["max_level"] >= 3)
    return {
        "total_attempts": attempts_count,
        "total_players": len(leaders),
        "completed_lv3": completed_lv3,
    }
