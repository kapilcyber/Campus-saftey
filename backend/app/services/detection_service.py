"""Zone polygon checks and YOLO detection orchestration."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

import numpy as np
from sqlalchemy.orm import Session

from app.ai import mediapipe_engine, yolo_engine
from app.events.publisher import publish_event
from app.models import Camera, StationaryObject, Zone


BAG_CLASSES = {"backpack", "handbag", "suitcase"}


def point_in_polygon(point: tuple[float, float], polygon: list[list[float]]) -> bool:
    """Ray casting; polygon coords normalized 0-1, point in pixel-normalized space."""
    x, y = point
    n = len(polygon)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def normalize_centroid(centroid: list[float], w: int, h: int) -> tuple[float, float]:
    return centroid[0] / w, centroid[1] / h


class DetectionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._frame_counters: dict[str, int] = {}
        self._stationary: dict[str, dict[int, dict]] = {}

    def should_process(self, camera_external_id: str, skip: int = 3) -> bool:
        n = self._frame_counters.get(camera_external_id, 0) + 1
        self._frame_counters[camera_external_id] = n
        return n % skip == 0

    def process_frame(
        self,
        frame: np.ndarray,
        camera: Camera,
        zone: Zone | None,
        authorized_in_zone: bool = False,
    ) -> dict[str, Any]:
        h, w = frame.shape[:2]
        tracks = yolo_engine.track(frame)
        persons = [t for t in tracks if t["class"] == "person"]
        objects = [t for t in tracks if t["class"] in BAG_CLASSES]

        zone_violations: list[dict] = []
        if zone and zone.is_restricted and zone.polygon_coords:
            poly = zone.polygon_coords
            for p in persons:
                nc = normalize_centroid(p["centroid"], w, h)
                if point_in_polygon(nc, poly) and not authorized_in_zone:
                    zone_violations.append(
                        {"type": "restricted_zone", "bbox": p["bbox"], "track_id": p.get("track_id")}
                    )

        stationary_alerts = self._check_stationary(objects, camera, w, h)
        fall_events = self._check_falls(persons, frame, camera)

        payload = {
            "camera_id": str(camera.id),
            "zone_id": str(zone.id) if zone else None,
            "persons": persons,
            "objects": objects,
            "person_count": len(persons),
            "zone_violations": zone_violations,
            "stationary_alerts": stationary_alerts,
            "fall_events": fall_events,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        publish_event("detection", payload)

        for v in zone_violations:
            publish_event(
                "alert",
                {
                    "alert_type": "restricted_zone",
                    "severity": "high",
                    "camera_id": str(camera.id),
                    "zone_id": str(zone.id) if zone else None,
                    "message": f"Unauthorized entry in restricted zone {zone.name if zone else ''}",
                    "metadata": v,
                },
            )

        for fa in fall_events:
            publish_event(
                "fall",
                {
                    "camera_id": str(camera.id),
                    "person_track_id": fa.get("track_id"),
                    "confidence": fa.get("confidence"),
                },
            )
            publish_event(
                "alert",
                {
                    "alert_type": "fall",
                    "severity": "critical",
                    "camera_id": str(camera.id),
                    "message": "Possible fall detected",
                    "metadata": fa,
                },
            )

        for sa in stationary_alerts:
            publish_event(
                "alert",
                {
                    "alert_type": "stationary_object",
                    "severity": "medium",
                    "camera_id": str(camera.id),
                    "message": "Unattended object detected",
                    "metadata": sa,
                },
            )

        return payload

    def _check_falls(self, persons: list[dict], frame: np.ndarray, camera: Camera) -> list[dict]:
        events = []
        for p in persons:
            x1, y1, x2, y2 = [int(v) for v in p["bbox"]]
            crop = frame[max(0, y1) : y2, max(0, x1) : x2]
            if crop.size == 0:
                continue
            result = mediapipe_engine.detect_fall_heuristic(crop)
            if result["is_fall"]:
                events.append({"track_id": p.get("track_id"), "confidence": result["confidence"]})
        return events

    def _check_stationary(
        self, objects: list[dict], camera: Camera, w: int, h: int, threshold_sec: float = 120
    ) -> list[dict]:
        key = str(camera.id)
        if key not in self._stationary:
            self._stationary[key] = {}
        now = datetime.now(timezone.utc)
        alerts = []
        active_ids = set()
        for obj in objects:
            tid = obj.get("track_id")
            if tid is None:
                continue
            active_ids.add(tid)
            entry = self._stationary[key].get(tid)
            bbox = obj["bbox"]
            if entry is None:
                self._stationary[key][tid] = {"first_seen": now, "last_bbox": bbox, "last_moved": now}
                continue
            if _bbox_iou(entry["last_bbox"], bbox) < 0.9:
                entry["last_moved"] = now
                entry["last_bbox"] = bbox
            elapsed = (now - entry["last_moved"]).total_seconds()
            if elapsed >= threshold_sec:
                alerts.append({"track_id": tid, "bbox": bbox, "stationary_seconds": elapsed})
        for tid in list(self._stationary[key].keys()):
            if tid not in active_ids:
                del self._stationary[key][tid]
        return alerts


def _bbox_iou(a: list[float], b: list[float]) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    area_a = (ax2 - ax1) * (ay2 - ay1)
    area_b = (bx2 - bx1) * (by2 - by1)
    union = area_a + area_b - inter + 1e-9
    return inter / union
