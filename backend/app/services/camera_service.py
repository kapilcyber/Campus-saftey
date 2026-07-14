import base64
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

import cv2
import numpy as np
import yaml
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.events.publisher import publish, publish_event
from app.models import Camera, Zone


class CameraService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_cameras(self) -> list[Camera]:
        return self.db.query(Camera).all()

    def get_by_external_id(self, external_id: str) -> Camera | None:
        return self.db.query(Camera).filter(Camera.external_id == external_id).first()

    def get(self, camera_id: UUID) -> Camera | None:
        return self.db.query(Camera).filter(Camera.id == camera_id).first()

    def create(self, data: dict[str, Any], zone: Zone, *, pending_approval: bool = True) -> Camera:
        cam = Camera(
            external_id=data["external_id"],
            name=data["name"],
            rtsp_url=data["rtsp_url"],
            zone_id=zone.id,
            camera_type=data.get("camera_type", "indoor"),
            building=data.get("building"),
            floor=data.get("floor"),
            location_name=data.get("location_name"),
            room_id=data.get("room_id"),
            enabled_modules=data.get("enabled_modules", []),
            fps_target=data.get("fps_target", 5),
            status="offline",
            approval_status="pending" if pending_approval else "approved",
            is_active=not pending_approval,
        )
        self.db.add(cam)
        self.db.commit()
        self.db.refresh(cam)
        return cam

    def update_camera(self, camera_id: UUID, data: dict[str, Any]) -> Camera | None:
        cam = self.get(camera_id)
        if not cam:
            return None
        for k, v in data.items():
            if v is not None and hasattr(cam, k):
                setattr(cam, k, v)
        self.db.commit()
        self.db.refresh(cam)
        return cam

    def update_status(self, camera_id: UUID, status: str, frame_rate: float | None = None) -> None:
        cam = self.get(camera_id)
        if cam:
            cam.status = status
            cam.last_seen_at = datetime.now(timezone.utc)
            if frame_rate is not None:
                cam.frame_rate = frame_rate
            if status == "offline":
                cam.consecutive_failures = (cam.consecutive_failures or 0) + 1
                if cam.consecutive_failures >= 3:
                    cam.status = "degraded"
            else:
                cam.consecutive_failures = 0
            self.db.commit()
            publish("camera.status", {"camera_id": str(camera_id), "status": cam.status})

    def sync_from_yaml(self) -> None:
        settings = get_settings()
        path = settings.config_dir / "cameras.yaml"
        if not path.exists():
            return
        with open(path) as f:
            data = yaml.safe_load(f) or {}
        for item in data.get("cameras", []):
            zone = (
                self.db.query(Zone)
                .filter(Zone.external_id == item["zone_id"])
                .first()
            )
            if not zone:
                continue
            existing = self.get_by_external_id(item["id"])
            if existing:
                existing.name = item["name"]
                existing.rtsp_url = item.get("rtsp_url", "0")
                existing.enabled_modules = item.get("enabled_modules", [])
                existing.fps_target = item.get("fps_target", 5)
                existing.zone_id = zone.id
            else:
                self.create(
                    {
                        "external_id": item["id"],
                        "name": item["name"],
                        "rtsp_url": item.get("rtsp_url", "0"),
                        "enabled_modules": item.get("enabled_modules", []),
                        "fps_target": item.get("fps_target", 5),
                    },
                    zone,
                )
        self.db.commit()

    @staticmethod
    def decode_frame(payload: dict[str, Any]) -> np.ndarray | None:
        try:
            raw = base64.b64decode(payload["frame_b64"])
            arr = np.frombuffer(raw, dtype=np.uint8)
            return cv2.imdecode(arr, cv2.IMREAD_COLOR)
        except Exception:
            return None

    @staticmethod
    def encode_frame(frame: np.ndarray, quality: int = 70) -> str:
        _, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
        return base64.b64encode(buf).decode("ascii")

    def publish_frame(self, camera: Camera, frame: np.ndarray) -> None:
        zone_id = str(camera.zone_id) if camera.zone_id else ""
        payload = {
            "frame_b64": self.encode_frame(frame),
            "timestamp": time.time(),
            "camera_id": str(camera.id),
            "camera_external_id": camera.external_id,
            "zone_id": zone_id,
            "enabled_modules": camera.enabled_modules or [],
        }
        publish(f"frames:{camera.external_id}", payload)
        self.update_status(camera.id, "online")
