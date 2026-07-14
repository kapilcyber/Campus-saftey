import json
from typing import Any

import redis

from app.core.config import get_settings

_client: redis.Redis | None = None


def get_redis() -> redis.Redis:
    global _client
    if _client is None:
        settings = get_settings()
        _client = redis.from_url(settings.redis_url, decode_responses=True)
    return _client


def publish(channel: str, payload: dict[str, Any]) -> None:
    get_redis().publish(channel, json.dumps(payload, default=str))


def publish_event(event_type: str, payload: dict[str, Any]) -> None:
    publish(f"events:{event_type}", payload)
