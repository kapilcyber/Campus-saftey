"""Fire and smoke detection via YOLOv8n custom model."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import numpy as np
from sqlalchemy.orm import Session

from app.ai import yolo_engine
from app.events.publisher import publish_event
from app.models import Camera


FIRE_CLASSES = {"fire", "smoke"}


class FireService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._last_alert: dict[str, float] = {}

    def process_frame(self, frame: np.ndarray, camera: Camera) -> list[dict[str, Any]]:
        detections = yolo_engine.detect_fire(frame)
        alerts = []
        for det in detections:
            cls_name = det["class"].lower()
            if cls_name not in FIRE_CLASSES and det["class_id"] not in (0, 1):
                # Custom model uses fire/smoke names; fallback accept any detection from fire model
                pass
            key = f"{camera.id}:{cls_name}"
            import time

            now = time.time()
            if now - self._last_alert.get(key, 0) < 30:
                continue
            self._last_alert[key] = now

            event = {
                "camera_id": str(camera.id),
                "class": det["class"],
                "confidence": det["confidence"],
                "bbox": det["bbox"],
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
            publish_event("fire", event)
            publish_event(
                "alert",
                {
                    "alert_type": cls_name if cls_name in FIRE_CLASSES else "fire",
                    "severity": "critical",
                    "camera_id": str(camera.id),
                    "message": f"{det['class']} detected on camera {camera.name}",
                    "metadata": event,
                },
            )
            alerts.append(event)
        return alerts
