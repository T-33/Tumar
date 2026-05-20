import json
import logging
from datetime import datetime, timezone, timedelta
from typing import Any

import httpx
from config import get_settings

log = logging.getLogger(__name__)

_JSON_FIELDS = {"layers_json", "matched_patterns", "pii_findings"}


def _parse_ts(value) -> datetime | None:
    if not value or not isinstance(value, str):
        return None
    raw = value.strip().replace(" ", "T", 1)
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def _serialize(data: dict) -> dict:
    out = {}
    for k, v in data.items():
        if v is None:
            continue
        if k in _JSON_FIELDS and not isinstance(v, str):
            out[k] = json.dumps(v, ensure_ascii=False)
        elif isinstance(v, datetime):
            out[k] = v.isoformat()
        else:
            out[k] = v
    return out


def _deserialize(row: dict) -> dict:
    out = dict(row)
    for k in _JSON_FIELDS:
        if k in out and isinstance(out[k], str):
            try:
                out[k] = json.loads(out[k])
            except Exception:
                pass
    return out


class NocoDBClient:
    def __init__(self):
        settings = get_settings()
        self._base_url = settings.nocodb_base_url.rstrip("/")
        self._token = settings.nocodb_api_token
        self._base_id = settings.nocodb_base_id
        self._events_table = settings.nocodb_events_table
        self._client = httpx.AsyncClient(
            headers={"xc-token": self._token},
            timeout=15.0,
        )

    def _url(self, table: str) -> str:
        return f"{self._base_url}/api/v1/db/data/noco/{self._base_id}/{table}/"

    async def ping(self) -> bool:
        try:
            r = await self._client.get(
                self._url(self._events_table),
                params={"limit": 1},
            )
            return r.status_code < 400
        except Exception as e:
            log.warning(f"NocoDB ping failed: {e}")
            return False

    async def create_event(self, data: dict) -> str:
        row = _serialize(data)
        r = await self._client.post(self._url(self._events_table), json=row)
        if r.status_code >= 400:
            log.warning(f"NocoDB create_event {r.status_code}: {r.text[:200]}")
        r.raise_for_status()
        return data.get("id", "")

    async def list_events(self, limit: int = 50, offset: int = 0) -> list[dict]:
        r = await self._client.get(
            self._url(self._events_table),
            params={"limit": limit, "offset": offset, "sort": "-ts"},
        )
        r.raise_for_status()
        return [_deserialize(row) for row in r.json().get("list", [])]

    async def get_event_by_id(self, event_id: str) -> dict | None:
        r = await self._client.get(
            self._url(self._events_table),
            params={"where": f"(id,eq,{event_id})", "limit": 1},
        )
        r.raise_for_status()
        rows = r.json().get("list", [])
        return _deserialize(rows[0]) if rows else None

    async def list_events_since(self, since_iso: str, limit: int = 500) -> list[dict]:
        # NocoDB stores `ts` as a text column, so server-side date comparison
        # (where=(ts,gte,...)) returns 422. Fetch recent rows and filter here.
        r = await self._client.get(
            self._url(self._events_table),
            params={"limit": limit, "sort": "-ts"},
        )
        r.raise_for_status()
        rows = [_deserialize(row) for row in r.json().get("list", [])]

        since = _parse_ts(since_iso)
        if since is None:
            return rows
        out = []
        for row in rows:
            ts = _parse_ts(row.get("ts"))
            if ts is None or ts >= since:
                out.append(row)
        return out

    async def seed_events(self, events: list[dict]) -> None:
        for event in events:
            try:
                await self.create_event(event)
            except Exception as e:
                log.warning(f"NocoDB seed_events row failed: {e}")

    async def count_all(self) -> int:
        r = await self._client.get(self._url(self._events_table), params={"limit": 1})
        r.raise_for_status()
        return r.json().get("pageInfo", {}).get("totalRows", 0)

    async def close(self):
        await self._client.aclose()


_nocodb: NocoDBClient | None = None


def get_nocodb() -> NocoDBClient | None:
    return _nocodb


def init_nocodb() -> NocoDBClient | None:
    global _nocodb
    settings = get_settings()
    if not settings.nocodb_api_token or not settings.nocodb_base_url:
        return None
    _nocodb = NocoDBClient()
    return _nocodb
