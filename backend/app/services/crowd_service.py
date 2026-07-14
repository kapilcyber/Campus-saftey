"""Crowd occupancy aggregation per zone."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.events.publisher import publish_event
from app.models import Zone
from app.services import crowd_state


class CrowdService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._last_alert: dict[str, datetime] = {}

    def handle_detection(self, event: dict[str, Any]) -> dict[str, Any] | None:
        zone_id = event.get("zone_id")
        if not zone_id:
            return None
        count = event.get("person_count", 0)
        crowd_state.set_zone_count(zone_id, count)

        zone = self.db.query(Zone).filter(Zone.id == zone_id).first()
        if not zone:
            return None

        threshold_exceeded = count > zone.max_occupancy
        result = {
            "zone_id": zone_id,
            "zone_name": zone.name,
            "count": count,
            "max_occupancy": zone.max_occupancy,
            "threshold_exceeded": threshold_exceeded,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        publish_event("crowd", result)

        if threshold_exceeded:
            now = datetime.now(timezone.utc)
            last = self._last_alert.get(zone_id)
            if last is None or (now - last).total_seconds() > 120:
                self._last_alert[zone_id] = now
                publish_event(
                    "alert",
                    {
                        "alert_type": "crowd_threshold",
                        "severity": "medium",
                        "zone_id": zone_id,
                        "message": f"Crowd threshold exceeded in {zone.name}: {count}/{zone.max_occupancy}",
                        "metadata": result,
                    },
                )
        return result

    def get_zone_occupancy(self, zone_id: str) -> dict[str, Any]:
        zone = self.db.query(Zone).filter(Zone.id == zone_id).first()
        count = crowd_state.get_zone_count(zone_id)
        return {
            "zone_id": zone_id,
            "zone_name": zone.name if zone else None,
            "count": count,
            "max_occupancy": zone.max_occupancy if zone else 0,
        }

    def analytics_summary(self) -> list[dict[str, Any]]:
        zones = self.db.query(Zone).all()
        return [
            {
                "zone_id": str(z.id),
                "zone_name": z.name,
                "current_count": crowd_state.get_zone_count(str(z.id)),
                "max_occupancy": z.max_occupancy,
            }
            for z in zones
        ]
