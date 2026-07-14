"""Non-blocking Redis pub/sub iteration with graceful shutdown."""

from __future__ import annotations

import json
import threading
from collections.abc import Iterator
from typing import Any

import redis.client


def iter_pubsub_messages(
    pubsub: redis.client.PubSub,
    stop_event: threading.Event | None = None,
) -> Iterator[tuple[str, dict[str, Any]]]:
    while True:
        if stop_event is not None and stop_event.is_set():
            break
        try:
            message = pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
        except Exception:
            break
        if not message or message.get("type") not in ("message", "pmessage"):
            continue
        channel = message.get("channel") or message.get("pattern", "")
        try:
            data = json.loads(message["data"])
        except (json.JSONDecodeError, TypeError):
            continue
        if not isinstance(data, dict):
            continue
        yield channel, data
