from fastapi import APIRouter, HTTPException

from gandalf.levels import all_levels, get_level, public_dict
from gandalf import storage

router = APIRouter(prefix="/api/gandalf", tags=["gandalf"])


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
