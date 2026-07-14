import json
from collections.abc import Callable
from typing import Any

import redis

from app.core.config import get_settings


class EventSubscriber:
    def __init__(self) -> None:
        settings = get_settings()
        self._redis = redis.from_url(settings.redis_url, decode_responses=True)
        self._pubsub = self._redis.pubsub()

    def subscribe(self, *channels: str) -> None:
        self._pubsub.subscribe(*channels)

    def psubscribe(self, *patterns: str) -> None:
        self._pubsub.psubscribe(*patterns)

    def listen(self, handler: Callable[[str, dict[str, Any]], None]) -> None:
        for message in self._pubsub.listen():
            if message["type"] not in ("message", "pmessage"):
                continue
            channel = message.get("channel") or message.get("pattern", "")
            try:
                data = json.loads(message["data"])
            except (json.JSONDecodeError, TypeError):
                continue
            handler(channel, data)

    def close(self) -> None:
        self._pubsub.close()
