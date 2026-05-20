import orjson
import asyncio
from typing import AsyncGenerator
import redis.asyncio as aioredis
from config import get_settings

CHANNEL = "tumar:events"

_redis: aioredis.Redis | None = None


def get_redis() -> aioredis.Redis:
    global _redis
    if _redis is None:
        settings = get_settings()
        _redis = aioredis.from_url(settings.redis_url, decode_responses=False)
    return _redis


async def publish_event(event: dict):
    r = get_redis()
    try:
        await r.publish(CHANNEL, orjson.dumps(event))
    except Exception:
        pass


HEARTBEAT_SECONDS = 15


async def event_stream() -> AsyncGenerator[str, None]:
    r = get_redis()
    try:
        pubsub = r.pubsub()
        await pubsub.subscribe(CHANNEL)
        # Poll with a timeout so we can emit a comment heartbeat during idle
        # periods. Without it, proxies/ingress drop the idle connection.
        while True:
            message = await pubsub.get_message(
                ignore_subscribe_messages=True, timeout=HEARTBEAT_SECONDS
            )
            if message is None:
                yield ": ping\n\n"
                continue
            if message["type"] == "message":
                data = message["data"]
                if isinstance(data, bytes):
                    data = data.decode("utf-8")
                yield f"data: {data}\n\n"
    except Exception as e:
        yield f"data: {orjson.dumps({'error': str(e)}).decode()}\n\n"
