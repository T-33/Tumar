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
