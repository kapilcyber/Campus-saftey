from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import ApprovalRequest, AuditLog
from app.schemas import ApprovalAction, ApprovalOut
from app.services.approval_service import ApprovalService

router = APIRouter(prefix="/approvals", tags=["approvals"])


@router.get("", response_model=list[ApprovalOut])
def list_approvals(
    status: str | None = Query("pending"),
    entity_type: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    q = db.query(ApprovalRequest).order_by(ApprovalRequest.created_at.desc())
    if status:
        q = q.filter(ApprovalRequest.status == status)
    if entity_type:
        q = q.filter(ApprovalRequest.entity_type == entity_type)
    return q.limit(200).all()


@router.put("/{approval_id}/approve", response_model=ApprovalOut)
def approve(
    approval_id: UUID,
    body: ApprovalAction,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    try:
        req = ApprovalService(db).approve(approval_id, user.id, body.notes)
        db.add(AuditLog(user_id=user.id, action="approve", resource_type="approval", resource_id=approval_id))
        db.commit()
        db.refresh(req)
        return req
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@router.put("/{approval_id}/reject", response_model=ApprovalOut)
def reject(
    approval_id: UUID,
    body: ApprovalAction,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    try:
        req = ApprovalService(db).reject(approval_id, user.id, body.notes)
        db.add(AuditLog(user_id=user.id, action="reject", resource_type="approval", resource_id=approval_id))
        db.commit()
        db.refresh(req)
        return req
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
