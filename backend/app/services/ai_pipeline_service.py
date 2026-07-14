"""In-process AI workers — detection, face recognition, alert persistence."""

from __future__ import annotations

import threading
import time

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.events.message_iter import iter_pubsub_messages
from app.events.subscriber import EventSubscriber
from app.models import Camera, Zone
from app.services.alert_service import AlertService
from app.services.attendance_service import AttendanceService
from app.services.camera_service import CameraService
from app.services.crowd_service import CrowdService
from app.services.detection_service import DetectionService
from app.services.face_service import FaceService
from app.services.fire_service import FireService


def run_detection_loop(stop_event: threading.Event) -> None:
    settings = get_settings()
    sub = EventSubscriber()
    sub.psubscribe("frames:*")
    try:
        for channel, payload in iter_pubsub_messages(sub._pubsub, stop_event):
            camera_external_id = payload.get("camera_external_id") or channel.split(":")[-1]
            db = SessionLocal()
            try:
                cam_svc = CameraService(db)
                camera = cam_svc.get_by_external_id(camera_external_id)
                if not camera:
                    continue
                frame = cam_svc.decode_frame(payload)
                if frame is None:
                    continue
                zone = db.query(Zone).filter(Zone.id == camera.zone_id).first()
                det_svc = DetectionService(db)
                if not det_svc.should_process(camera_external_id, settings.frame_skip):
                    continue

                modules = camera.enabled_modules or []
                result = det_svc.process_frame(frame, camera, zone)

                if "crowd" in modules or "detection" in modules:
                    CrowdService(db).handle_detection(
                        {
                            "zone_id": str(zone.id) if zone else None,
                            "person_count": result.get("person_count", 0),
                        }
                    )

                if "fire" in modules:
                    FireService(db).process_frame(frame, camera)
            finally:
                db.close()
    finally:
        sub.close()


def run_face_loop(stop_event: threading.Event) -> None:
    settings = get_settings()
    sub = EventSubscriber()
    sub.psubscribe("frames:*")
    last_face: dict[str, float] = {}
    face_interval = 1.0 / max(settings.face_fps, 1)
    try:
        for channel, payload in iter_pubsub_messages(sub._pubsub, stop_event):
            camera_external_id = payload.get("camera_external_id") or channel.split(":")[-1]
            modules = payload.get("enabled_modules") or []
            if "face" not in modules and "attendance" not in modules:
                continue

            now = time.time()
            if now - last_face.get(camera_external_id, 0) < face_interval:
                continue
            last_face[camera_external_id] = now

            db = SessionLocal()
            try:
                cam_svc = CameraService(db)
                frame = cam_svc.decode_frame(payload)
                if frame is None:
                    continue
                camera = cam_svc.get_by_external_id(camera_external_id)
                if not camera:
                    continue

                face_svc = FaceService(db)
                result = face_svc.process_frame(
                    frame, str(camera.id), payload.get("zone_id")
                )
                if result and not result.get("is_unknown"):
                    AttendanceService(db).handle_face_event(
                        {
                            "person_id": result["person_id"],
                            "person_type": result["person_type"],
                            "zone_id": payload.get("zone_id"),
                            "camera_id": str(camera.id),
                            "confidence": result["confidence"],
                            "is_unknown": False,
                        }
                    )
            finally:
                db.close()
    finally:
        sub.close()


def run_alert_loop(stop_event: threading.Event) -> None:
    sub = EventSubscriber()
    sub.psubscribe("events:*")
    try:
        for channel, payload in iter_pubsub_messages(sub._pubsub, stop_event):
            db = SessionLocal()
            try:
                if "events:alert" in channel or channel.endswith(":alert"):
                    AlertService(db).handle_event(payload)
            finally:
                db.close()
    finally:
        sub.close()


class AiPipelineService:
    _instance: AiPipelineService | None = None
    _lock = threading.Lock()

    def __init__(self) -> None:
        self._detection_stop = threading.Event()
        self._face_stop = threading.Event()
        self._alert_stop = threading.Event()
        self._detection_thread: threading.Thread | None = None
        self._face_thread: threading.Thread | None = None
        self._alert_thread: threading.Thread | None = None

    @classmethod
    def get(cls) -> AiPipelineService:
        with cls._lock:
            if cls._instance is None:
                cls._instance = AiPipelineService()
            return cls._instance

    def _thread_alive(self, t: threading.Thread | None) -> bool:
        return t is not None and t.is_alive()

    def status(self) -> dict:
        return {
            "detection": self._thread_alive(self._detection_thread),
            "face": self._thread_alive(self._face_thread),
            "alerts": self._thread_alive(self._alert_thread),
            "running": any(
                [
                    self._thread_alive(self._detection_thread),
                    self._thread_alive(self._face_thread),
                    self._thread_alive(self._alert_thread),
                ]
            ),
        }

    def start_detection(self) -> dict:
        with self._lock:
            if self._thread_alive(self._detection_thread):
                return self.status()
            self._detection_stop.clear()
            self._detection_thread = threading.Thread(
                target=run_detection_loop,
                args=(self._detection_stop,),
                daemon=True,
                name="pipeline-detection",
            )
            self._detection_thread.start()
        return self.status()

    def stop_detection(self) -> dict:
        with self._lock:
            if not self._thread_alive(self._detection_thread):
                return self.status()
            self._detection_stop.set()
            t = self._detection_thread
        if t:
            t.join(timeout=5)
        with self._lock:
            self._detection_thread = None
            self._detection_stop.clear()
        return self.status()

    def start_face(self) -> dict:
        with self._lock:
            if self._thread_alive(self._face_thread):
                return self.status()
            self._face_stop.clear()
            self._face_thread = threading.Thread(
                target=run_face_loop,
                args=(self._face_stop,),
                daemon=True,
                name="pipeline-face",
            )
            self._face_thread.start()
        return self.status()

    def stop_face(self) -> dict:
        with self._lock:
            if not self._thread_alive(self._face_thread):
                return self.status()
            self._face_stop.set()
            t = self._face_thread
        if t:
            t.join(timeout=5)
        with self._lock:
            self._face_thread = None
            self._face_stop.clear()
        return self.status()

    def start_alerts(self) -> dict:
        with self._lock:
            if self._thread_alive(self._alert_thread):
                return self.status()
            self._alert_stop.clear()
            self._alert_thread = threading.Thread(
                target=run_alert_loop,
                args=(self._alert_stop,),
                daemon=True,
                name="pipeline-alerts",
            )
            self._alert_thread.start()
        return self.status()

    def stop_alerts(self) -> dict:
        with self._lock:
            if not self._thread_alive(self._alert_thread):
                return self.status()
            self._alert_stop.set()
            t = self._alert_thread
        if t:
            t.join(timeout=5)
        with self._lock:
            self._alert_thread = None
            self._alert_stop.clear()
        return self.status()

    def start_all(self) -> dict:
        self.start_detection()
        self.start_face()
        self.start_alerts()
        return self.status()

    def stop_all(self) -> dict:
        self.stop_detection()
        self.stop_face()
        self.stop_alerts()
        return self.status()
