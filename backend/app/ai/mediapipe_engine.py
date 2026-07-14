"""MediaPipe pose for fall detection heuristics."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

_pose = None


def _get_pose_landmarker():
    global _pose
    if _pose is not None:
        return _pose
    try:
        import mediapipe as mp
        from mediapipe.tasks import python as mp_python
        from mediapipe.tasks.python import vision

        base_options = mp_python.BaseOptions(model_asset_path=None)
        options = vision.PoseLandmarkerOptions(
            base_options=base_options,
            running_mode=vision.RunningMode.IMAGE,
            num_poses=1,
        )
        _pose = vision.PoseLandmarker.create_from_options(options)
        return _pose
    except Exception:
        return None


def detect_fall_heuristic(crop_bgr: np.ndarray) -> dict[str, Any]:
    """Simple fall heuristic: person crop aspect ratio + horizontal layout."""
    h, w = crop_bgr.shape[:2]
    if h < 10 or w < 10:
        return {"is_fall": False, "confidence": 0.0}

    aspect = w / h
    # Fallen person crops tend to be wider than tall
    is_horizontal = aspect > 1.2
    confidence = min(1.0, max(0.0, (aspect - 1.0) * 0.5)) if is_horizontal else 0.0

    # Try MediaPipe pose landmarks if available
    try:
        import mediapipe as mp

        rgb = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB)
        with mp.solutions.pose.Pose(static_image_mode=True, min_detection_confidence=0.5) as pose:
            result = pose.process(rgb)
            if result.pose_landmarks:
                lm = result.pose_landmarks.landmark
                shoulder_y = (lm[11].y + lm[12].y) / 2
                hip_y = (lm[23].y + lm[24].y) / 2
                if abs(shoulder_y - hip_y) < 0.08:
                    is_horizontal = True
                    confidence = max(confidence, 0.75)
    except Exception:
        pass

    return {"is_fall": is_horizontal and confidence > 0.5, "confidence": confidence}
