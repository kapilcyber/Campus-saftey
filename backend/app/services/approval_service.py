"""Generic approval workflow service."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import ApprovalRequest
from app.services.notification_service import NotificationService


class ApprovalService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.notifications = NotificationService(db)

    def create_request(
        self,
        *,
        entity_type: str,
        entity_id: UUID,
        requested_by: UUID | None = None,
        metadata: dict[str, Any] | None = None,
    ) -> ApprovalRequest:
        req = ApprovalRequest(
            entity_type=entity_type,
            entity_id=entity_id,
            status="pending",
            requested_by=requested_by,
            metadata_json=metadata,
        )
        self.db.add(req)
        self.db.flush()
        self.notifications.notify(
            roles=["admin"],
            ntype=f"{entity_type}_approval_pending",
            title=f"Approval required: {entity_type}",
            body=f"A new {entity_type} requires your approval.",
            entity_type=entity_type,
            entity_id=entity_id,
        )
        return req

    def approve(self, request_id: UUID, reviewer_id: UUID, notes: str | None = None) -> ApprovalRequest:
        req = self.db.query(ApprovalRequest).filter(ApprovalRequest.id == request_id).first()
        if not req or req.status != "pending":
            raise ValueError("Approval request not found or already processed")
        req.status = "approved"
        req.reviewed_by = reviewer_id
        req.reviewed_at = datetime.now(timezone.utc)
        req.notes = notes
        self.db.flush()
        self._on_approved(req)
        return req

    def reject(self, request_id: UUID, reviewer_id: UUID, notes: str | None = None) -> ApprovalRequest:
        req = self.db.query(ApprovalRequest).filter(ApprovalRequest.id == request_id).first()
        if not req or req.status != "pending":
            raise ValueError("Approval request not found or already processed")
        req.status = "rejected"
        req.reviewed_by = reviewer_id
        req.reviewed_at = datetime.now(timezone.utc)
        req.notes = notes
        self.db.flush()
        self._on_rejected(req)
        return req

    def _on_approved(self, req: ApprovalRequest) -> None:
        from app.models import Camera, RoomCamera, Visitor

        if req.entity_type == "visitor":
            visitor = self.db.query(Visitor).filter(Visitor.id == req.entity_id).first()
            if visitor:
                visitor.approval_status = "approved"
                visitor.visit_status = "approved"
                from app.services.face_service import FaceService

                FaceService(self.db).try_enroll_visitor_from_saved_photo(visitor)
                self.notifications.notify(
                    roles=["admin", "security"],
                    ntype="visitor_approved",
                    title="Visitor approved",
                    body=f"{visitor.full_name} has been approved.",
                    entity_type="visitor",
                    entity_id=visitor.id,
                )
        elif req.entity_type == "camera":
            camera = self.db.query(Camera).filter(Camera.id == req.entity_id).first()
            if camera:
                camera.approval_status = "approved"
                camera.is_active = True
                self.notifications.notify(
                    roles=["admin", "security"],
                    ntype="camera_approved",
                    title="Camera approved",
                    body=f"Camera {camera.name} is now active.",
                    entity_type="camera",
                    entity_id=camera.id,
                )
        elif req.entity_type == "camera_assignment":
            assignment = self.db.query(RoomCamera).filter(RoomCamera.id == req.entity_id).first()
            if assignment:
                assignment.assignment_status = "approved"
                assignment.approved_at = datetime.now(timezone.utc)

    def _on_rejected(self, req: ApprovalRequest) -> None:
        from app.models import Camera, RoomCamera, Visitor

        if req.entity_type == "visitor":
            visitor = self.db.query(Visitor).filter(Visitor.id == req.entity_id).first()
            if visitor:
                visitor.approval_status = "rejected"
                visitor.visit_status = "rejected"
                self.notifications.notify(
                    roles=["admin", "security"],
                    ntype="visitor_rejected",
                    title="Visitor rejected",
                    body=f"{visitor.full_name} was rejected.",
                    entity_type="visitor",
                    entity_id=visitor.id,
                )
        elif req.entity_type == "camera":
            camera = self.db.query(Camera).filter(Camera.id == req.entity_id).first()
            if camera:
                camera.approval_status = "rejected"
                camera.is_active = False
        elif req.entity_type == "camera_assignment":
            assignment = self.db.query(RoomCamera).filter(RoomCamera.id == req.entity_id).first()
            if assignment:
                assignment.assignment_status = "rejected"
