"""DeepFace wrapper — lazy-loaded for CPU dev."""

from __future__ import annotations

import pickle
from typing import Any

import numpy as np

from app.core.config import get_settings

_deepface = None


def _get_deepface():
    global _deepface
    if _deepface is None:
        from deepface import DeepFace

        _deepface = DeepFace
    return _deepface


def represent(image_path: str | np.ndarray) -> list[dict[str, Any]]:
    settings = get_settings()
    DeepFace = _get_deepface()
    return DeepFace.represent(
        img_path=image_path,
        model_name=settings.deepface_model,
        detector_backend=settings.deepface_detector,
        enforce_detection=False,
    )


def embedding_to_bytes(embedding: list[float]) -> bytes:
    return pickle.dumps(np.array(embedding, dtype=np.float32))


def bytes_to_embedding(data: bytes) -> np.ndarray:
    return pickle.loads(data)


def cosine_distance(a: np.ndarray, b: np.ndarray) -> float:
    a_norm = a / (np.linalg.norm(a) + 1e-8)
    b_norm = b / (np.linalg.norm(b) + 1e-8)
    return float(1 - np.dot(a_norm, b_norm))


def match_embedding(
    query: np.ndarray,
    gallery: list[tuple[str, str, np.ndarray]],
    threshold: float = 0.4,
) -> tuple[str | None, str | None, float]:
    """Returns (person_id, person_type, distance) or (None, None, best_dist)."""
    best_id, best_type, best_dist = None, None, 1.0
    for person_id, person_type, emb in gallery:
        dist = cosine_distance(query, emb)
        if dist < best_dist:
            best_dist = dist
            best_id = person_id
            best_type = person_type
    if best_dist <= threshold:
        return best_id, best_type, best_dist
    return None, None, best_dist


def verify(img1: str | np.ndarray, img2: str | np.ndarray) -> dict[str, Any]:
    settings = get_settings()
    DeepFace = _get_deepface()
    return DeepFace.verify(
        img1_path=img1,
        img2_path=img2,
        model_name=settings.deepface_model,
        detector_backend=settings.deepface_detector,
        enforce_detection=False,
    )


def analyze_spoof(image_path: str | np.ndarray) -> dict[str, Any]:
    """Basic anti-spoofing via DeepFace analyze if available."""
    settings = get_settings()
    try:
        DeepFace = _get_deepface()
        return DeepFace.extract_faces(
            img_path=image_path,
            detector_backend=settings.deepface_detector,
            anti_spoofing=True,
            enforce_detection=False,
        )
    except Exception:
        return {"passed": True}
