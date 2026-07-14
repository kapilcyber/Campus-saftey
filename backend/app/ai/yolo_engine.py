"""Singleton YOLOv8n inference engine."""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any

import numpy as np

from app.core.config import get_settings

_lock = threading.Lock()
_model = None
_fire_model = None


def _load_yolo(weights: Path | str | None = None):
    from ultralytics import YOLO

    settings = get_settings()
    path = weights or settings.yolo_model_abs
    if not Path(path).exists():
        path = "yolov8n.pt"
    return YOLO(str(path))


def get_yolo_model():
    global _model
    with _lock:
        if _model is None:
            _model = _load_yolo()
        return _model


def get_fire_model():
    global _fire_model
    with _lock:
        if _fire_model is None:
            settings = get_settings()
            if settings.fire_model_abs.exists():
                _fire_model = _load_yolo(settings.fire_model_abs)
            else:
                _fire_model = get_yolo_model()
        return _fire_model


def detect(frame: np.ndarray, conf: float = 0.4) -> list[dict[str, Any]]:
    model = get_yolo_model()
    results = model.predict(frame, conf=conf, device=get_settings().device, verbose=False)
    detections: list[dict[str, Any]] = []
    if not results:
        return detections
    for box in results[0].boxes:
        cls_id = int(box.cls[0])
        name = results[0].names[cls_id]
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        detections.append(
            {
                "class": name,
                "class_id": cls_id,
                "confidence": float(box.conf[0]),
                "bbox": [x1, y1, x2, y2],
                "centroid": [(x1 + x2) / 2, (y1 + y2) / 2],
            }
        )
    return detections


def track(frame: np.ndarray, conf: float = 0.4) -> list[dict[str, Any]]:
    model = get_yolo_model()
    results = model.track(
        frame,
        conf=conf,
        device=get_settings().device,
        tracker="bytetrack.yaml",
        persist=True,
        verbose=False,
    )
    tracks: list[dict[str, Any]] = []
    if not results or results[0].boxes is None:
        return tracks
    for box in results[0].boxes:
        cls_id = int(box.cls[0])
        name = results[0].names[cls_id]
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        track_id = int(box.id[0]) if box.id is not None else None
        tracks.append(
            {
                "class": name,
                "class_id": cls_id,
                "confidence": float(box.conf[0]),
                "bbox": [x1, y1, x2, y2],
                "centroid": [(x1 + x2) / 2, (y1 + y2) / 2],
                "track_id": track_id,
            }
        )
    return tracks


def detect_fire(frame: np.ndarray, conf: float = 0.35) -> list[dict[str, Any]]:
    model = get_fire_model()
    results = model.predict(frame, conf=conf, device=get_settings().device, verbose=False)
    out: list[dict[str, Any]] = []
    if not results:
        return out
    for box in results[0].boxes:
        cls_id = int(box.cls[0])
        name = results[0].names[cls_id]
        x1, y1, x2, y2 = box.xyxy[0].tolist()
        out.append(
            {
                "class": name,
                "confidence": float(box.conf[0]),
                "bbox": [x1, y1, x2, y2],
            }
        )
    return out
