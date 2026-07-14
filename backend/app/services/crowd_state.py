"""Shared crowd occupancy counts via Redis (worker ↔ API)."""

from __future__ import annotations

from app.events.publisher import get_redis

_PREFIX = "crowd:zone:"
_TTL_SEC = 600


def set_zone_count(zone_id: str, count: int) -> None:
    get_redis().set(f"{_PREFIX}{zone_id}", str(count), ex=_TTL_SEC)


def get_zone_count(zone_id: str) -> int:
    val = get_redis().get(f"{_PREFIX}{zone_id}")
    if val is None:
        return 0
    try:
        return int(val)
    except (TypeError, ValueError):
        return 0


def all_zone_counts() -> dict[str, int]:
    counts: dict[str, int] = {}
    for key in get_redis().scan_iter(f"{_PREFIX}*"):
        zone_id = key.removeprefix(_PREFIX)
        counts[zone_id] = get_zone_count(zone_id)
    return counts
