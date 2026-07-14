"""In-process camera ingest — start/stop from API or standalone worker."""

from __future__ import annotations

import sys
import threading
import time
from uuid import UUID

import cv2

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models import Camera
from app.services.camera_service import CameraService


def _is_placeholder(rtsp_url: str) -> bool:
    return "placeholder" in rtsp_url.lower()


def _open_capture(rtsp_url: str) -> cv2.VideoCapture:
    if rtsp_url.isdigit():
        idx = int(rtsp_url)
        if sys.platform == "win32":
            cap = cv2.VideoCapture(idx, cv2.CAP_DSHOW)
            if cap.isOpened():
                return cap
        return cv2.VideoCapture(idx)
    return cv2.VideoCapture(rtsp_url)


class CameraIngestService:
    _instance: CameraIngestService | None = None
    _lock = threading.Lock()

    def __init__(self) -> None:
        self._running = False
        self._stop_event = threading.Event()
        self._supervisor: threading.Thread | None = None
        self._camera_threads: dict[str, threading.Thread] = {}

    @classmethod
    def get(cls) -> CameraIngestService:
        with cls._lock:
            if cls._instance is None:
                cls._instance = CameraIngestService()
            return cls._instance

    def status(self) -> dict:
        alive = [eid for eid, t in self._camera_threads.items() if t.is_alive()]
        return {
            "running": self._running,
            "active_streams": alive,
            "stream_count": len(alive),
        }

    def start(self) -> dict:
        with self._lock:
            if self._running:
                return self.status()
            self._stop_event.clear()
            self._running = True
            self._supervisor = threading.Thread(target=self._supervisor_loop, daemon=True, name="ingest-supervisor")
            self._supervisor.start()
        return self.status()

    def stop(self) -> dict:
        with self._lock:
            if not self._running:
                return self.status()
            self._running = False
            self._stop_event.set()
        if self._supervisor and self._supervisor.is_alive():
            self._supervisor.join(timeout=5)
        for t in list(self._camera_threads.values()):
            if t.is_alive():
                t.join(timeout=3)
        self._camera_threads.clear()
        self._stop_event.clear()
        return self.status()

    def _supervisor_loop(self) -> None:
        settings = get_settings()
        while self._running and not self._stop_event.is_set():
            db = SessionLocal()
            try:
                cameras = db.query(Camera).limit(settings.max_cameras).all()
                active_ids = {c.external_id for c in cameras}
                for cam in cameras:
                    if self._stop_event.is_set():
                        break
                    t = self._camera_threads.get(cam.external_id)
                    if t is None or not t.is_alive():
                        t = threading.Thread(
                            target=self._camera_loop,
                            args=(cam.id,),
                            daemon=True,
                            name=f"ingest-{cam.external_id}",
                        )
                        t.start()
                        self._camera_threads[cam.external_id] = t
                for eid in list(self._camera_threads.keys()):
                    if eid not in active_ids:
                        del self._camera_threads[eid]
            finally:
                db.close()
            self._stop_event.wait(10)

    def _camera_loop(self, camera_id: UUID) -> None:
        while self._running and not self._stop_event.is_set():
            db = SessionLocal()
            cap = None
            try:
                camera = db.query(Camera).filter(Camera.id == camera_id).first()
                if not camera:
                    return
                svc = CameraService(db)
                if _is_placeholder(camera.rtsp_url):
                    svc.update_status(camera.id, "offline")
                    if self._stop_event.wait(30):
                        return
                    continue

                cap = _open_capture(camera.rtsp_url)
                if not cap.isOpened():
                    svc.update_status(camera.id, "offline")
                    if self._stop_event.wait(5):
                        return
                    continue

                fps_target = max(camera.fps_target or 5, 1)
                interval = 1.0 / fps_target
                last = 0.0
                fail_count = 0

                while (
                    self._running
                    and not self._stop_event.is_set()
                    and fail_count < 30
                ):
                    ret, frame = cap.read()
                    if not ret:
                        fail_count += 1
                        time.sleep(0.1)
                        continue
                    fail_count = 0
                    now = time.time()
                    if now - last >= interval:
                        svc.publish_frame(camera, frame)
                        last = now
            except Exception as e:
                print(f"Camera {camera_id} ingest error: {e}")
            finally:
                db.close()
                if cap is not None:
                    try:
                        cap.release()
                    except Exception:
                        pass
                if self._stop_event.wait(5):
                    return


def run_forever() -> None:
    """CLI worker entry — blocks until interrupted."""
    svc = CameraIngestService.get()
    svc.start()
    print("Camera ingest worker started")
    try:
        while svc._running:
            time.sleep(1)
    except KeyboardInterrupt:
        svc.stop()
