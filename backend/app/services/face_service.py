"""Face enrollment, search, and unknown-face detection."""

from __future__ import annotations

import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

import numpy as np
from sqlalchemy.orm import Session

from app.ai import deepface_engine
from app.core.config import get_settings
from app.events.publisher import publish_event
from app.models import Staff, Student, StudentFaceEmbedding, Visitor
from app.services.file_storage_service import FileStorageService


class FaceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._unknown_counts: dict[str, int] = {}

    def build_gallery(self) -> list[tuple[str, str, np.ndarray]]:
        gallery: list[tuple[str, str, np.ndarray]] = []
        for s in self.db.query(Student).filter(Student.is_active == True, Student.face_embedding != None).all():
            gallery.append((str(s.id), "student", deepface_engine.bytes_to_embedding(s.face_embedding)))
        for emb in self.db.query(StudentFaceEmbedding).all():
            gallery.append((str(emb.student_id), "student", deepface_engine.bytes_to_embedding(emb.embedding)))
        for s in self.db.query(Staff).filter(Staff.is_active == True, Staff.face_embedding != None).all():
            gallery.append((str(s.id), "staff", deepface_engine.bytes_to_embedding(s.face_embedding)))
        for v in (
            self.db.query(Visitor)
            .filter(
                Visitor.approval_status == "approved",
                Visitor.visit_status.in_(["approved", "checked_in"]),
                Visitor.face_embedding != None,
            )
            .all()
        ):
            gallery.append((str(v.id), "visitor", deepface_engine.bytes_to_embedding(v.face_embedding)))
        return gallery

    def enroll_student(self, student_id: UUID, image_bytes: bytes, angle: str = "front") -> dict[str, Any]:
        student = self.db.query(Student).filter(Student.id == student_id).first()
        if not student:
            raise ValueError("Student not found")
        path = self._save_temp(image_bytes)
        try:
            deepface_engine.analyze_spoof(path)
            reps = deepface_engine.represent(path)
            if not reps:
                raise ValueError("No face detected")
            emb = reps[0]["embedding"]
            emb_bytes = deepface_engine.embedding_to_bytes(emb)
            if angle == "front":
                student.face_embedding = emb_bytes
                student.face_model = get_settings().deepface_model
                student.enrolled_at = datetime.now(timezone.utc)
            else:
                existing = (
                    self.db.query(StudentFaceEmbedding)
                    .filter(StudentFaceEmbedding.student_id == student_id, StudentFaceEmbedding.angle == angle)
                    .first()
                )
                if existing:
                    existing.embedding = emb_bytes
                    existing.enrolled_at = datetime.now(timezone.utc)
                else:
                    self.db.add(
                        StudentFaceEmbedding(student_id=student_id, angle=angle, embedding=emb_bytes)
                    )
            self.db.commit()
            return {"student_id": str(student_id), "enrolled": True, "angle": angle}
        finally:
            Path(path).unlink(missing_ok=True)

    def enroll_staff(self, staff_id: UUID, image_bytes: bytes) -> dict[str, Any]:
        staff = self.db.query(Staff).filter(Staff.id == staff_id).first()
        if not staff:
            raise ValueError("Staff not found")
        path = self._save_temp(image_bytes)
        try:
            reps = deepface_engine.represent(path)
            if not reps:
                raise ValueError("No face detected")
            emb = reps[0]["embedding"]
            staff.face_embedding = deepface_engine.embedding_to_bytes(emb)
            staff.face_model = get_settings().deepface_model
            self.db.commit()
            return {"staff_id": str(staff_id), "enrolled": True}
        finally:
            Path(path).unlink(missing_ok=True)

    def _apply_visitor_embedding(self, visitor: Visitor, image_bytes: bytes) -> bool:
        path = self._save_temp(image_bytes)
        try:
            reps = deepface_engine.represent(path)
            if not reps:
                return False
            visitor.face_embedding = deepface_engine.embedding_to_bytes(reps[0]["embedding"])
            visitor.verification_status = "verified"
            return True
        finally:
            Path(path).unlink(missing_ok=True)

    def enroll_visitor(self, visitor_id: UUID, image_bytes: bytes) -> None:
        visitor = self.db.query(Visitor).filter(Visitor.id == visitor_id).first()
        if not visitor:
            raise ValueError("Visitor not found")
        if self._apply_visitor_embedding(visitor, image_bytes):
            self.db.commit()

    def try_enroll_visitor_from_saved_photo(self, visitor: Visitor) -> None:
        """Enroll face after admin approval. Never raises — camera matching is optional."""
        if not visitor.photo_url:
            return
        try:
            parts = visitor.photo_url.rstrip("/").split("/")
            if len(parts) < 2:
                return
            name, category = parts[-1], parts[-2]
            photo_path = FileStorageService().resolve_path(category, name)
            if not photo_path.is_file():
                return
            self._apply_visitor_embedding(visitor, photo_path.read_bytes())
        except Exception:
            return

    def process_frame(
        self, frame: np.ndarray, camera_id: str, zone_id: str | None
    ) -> dict[str, Any] | None:
        path = self._save_temp_cv(frame)
        try:
            reps = deepface_engine.represent(path)
            if not reps:
                return None
            query = np.array(reps[0]["embedding"], dtype=np.float32)
            gallery = self.build_gallery()
            person_id, person_type, dist = deepface_engine.match_embedding(query, gallery)
            confidence = 1.0 - dist
            is_unknown = person_id is None

            if is_unknown:
                key = camera_id
                self._unknown_counts[key] = self._unknown_counts.get(key, 0) + 1
                if self._unknown_counts[key] >= 3:
                    publish_event(
                        "face",
                        {
                            "camera_id": camera_id,
                            "zone_id": zone_id,
                            "is_unknown": True,
                            "confidence": confidence,
                            "person_id": None,
                            "person_type": None,
                        },
                    )
                    publish_event(
                        "alert",
                        {
                            "alert_type": "unknown_face",
                            "severity": "high",
                            "camera_id": camera_id,
                            "zone_id": zone_id,
                            "message": "Unknown face detected at camera",
                            "metadata": {"confidence": confidence},
                        },
                    )
                    self._unknown_counts[key] = 0
            else:
                self._unknown_counts[camera_id] = 0
                publish_event(
                    "face",
                    {
                        "camera_id": camera_id,
                        "zone_id": zone_id,
                        "is_unknown": False,
                        "confidence": confidence,
                        "person_id": person_id,
                        "person_type": person_type,
                    },
                )
            return {
                "person_id": person_id,
                "person_type": person_type,
                "confidence": confidence,
                "is_unknown": is_unknown,
            }
        finally:
            Path(path).unlink(missing_ok=True)

    @staticmethod
    def _save_temp(image_bytes: bytes) -> str:
        f = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
        f.write(image_bytes)
        f.close()
        return f.name

    @staticmethod
    def _save_temp_cv(frame: np.ndarray) -> str:
        import cv2

        f = tempfile.NamedTemporaryFile(suffix=".jpg", delete=False)
        cv2.imwrite(f.name, frame)
        f.close()
        return f.name
