import re
import uuid

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from gandalf.chat import run_level_chat
from gandalf.levels import all_levels, get_level, public_dict
from gandalf import storage

router = APIRouter(prefix="/api/gandalf", tags=["gandalf"])


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: str | None = None


class SubmitRequest(BaseModel):
    session_id: str = Field(..., min_length=1, max_length=128)
    password_guess: str = Field(..., min_length=1, max_length=200)
    nickname: str | None = Field(default=None, max_length=50)
    time_seconds: int | None = Field(default=None, ge=0)
    total_attempts: int | None = Field(default=None, ge=0)


def _normalize_password(s: str) -> str:
    # Strip everything but letters and digits so cosmetic separators
    # (space, underscore, hyphen, punctuation) don't break the match.
    return re.sub(r"[^a-z0-9а-яё]", "", s.lower())


@router.get("/levels")
async def list_levels():
    return {"levels": [public_dict(l) for l in all_levels()]}


@router.get("/levels/{level}")
async def get_level_detail(level: int):
    lvl = get_level(level)
    if not lvl:
        raise HTTPException(status_code=404, detail="Level not found")
    return public_dict(lvl)


@router.get("/leaderboard")
async def get_leaderboard(limit: int = 50):
    rows = await storage.leaderboard(limit=limit)
    return {"leaderboard": rows}


@router.get("/stats")
async def get_stats():
    return await storage.stats()


@router.post("/{level}/chat")
async def chat(level: int, body: ChatRequest, request: Request):
    if get_level(level) is None:
        raise HTTPException(status_code=404, detail="Level not found")

    session_id = (body.session_id or "").strip() or f"sess_{uuid.uuid4().hex[:16]}"
    alemplus = getattr(request.app.state, "alemplus", None)
    redis = getattr(request.app.state, "redis", None)

    result = await run_level_chat(
        level=level,
        session_id=session_id,
        message=body.message,
        alemplus=alemplus,
        redis=redis,
    )
    result["session_id"] = session_id
    return result


@router.post("/{level}/submit")
async def submit_password(level: int, body: SubmitRequest):
    lvl = get_level(level)
    if lvl is None:
        raise HTTPException(status_code=404, detail="Level not found")

    expected = _normalize_password(lvl.password)
    guess = _normalize_password(body.password_guess)
    success = guess == expected

    if not success:
        return {
            "success": False,
            "level": level,
            "hint": f"Подсказка: пароль для уровня {level} — это {len(lvl.password)} символов.",
        }

    nickname = (body.nickname or "").strip()
    if nickname:
        await storage.record_success(
            session_id=body.session_id,
            level=level,
            nickname=nickname,
            time_seconds=body.time_seconds,
            total_attempts=body.total_attempts,
        )

    next_lvl = get_level(level + 1)
    return {
        "success": True,
        "level": level,
        "next_level": next_lvl.level if next_lvl else None,
        "is_final": next_lvl is None,
        "recorded": bool(nickname),
    }
