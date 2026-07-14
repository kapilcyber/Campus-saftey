from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import AttendanceEvent, AuditLog
from app.schemas import AttendanceOut
from app.services.attendance_query_service import enrich_attendance

router = APIRouter(prefix="/face", tags=["face"])


@router.get("/verifications", response_model=list[AttendanceOut])
def verification_queue(
    status: str = Query("pending"),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    events = (
        db.query(AttendanceEvent)
        .filter(AttendanceEvent.verification_status == status)
        .order_by(AttendanceEvent.event_at.desc())
        .limit(100)
        .all()
    )
    return enrich_attendance(db, events)


@router.put("/verifications/{event_id}/confirm", response_model=AttendanceOut)
def confirm_verification(
    event_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    event = db.query(AttendanceEvent).filter(AttendanceEvent.id == event_id).first()
    if not event:
        raise HTTPException(404, "Not found")
    event.verification_status = "verified"
    db.add(AuditLog(user_id=user.id, action="confirm_face", resource_type="attendance", resource_id=event_id))
    db.commit()
    db.refresh(event)
    return enrich_attendance(db, [event])[0]


@router.put("/verifications/{event_id}/reject", response_model=AttendanceOut)
def reject_verification(
    event_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    event = db.query(AttendanceEvent).filter(AttendanceEvent.id == event_id).first()
    if not event:
        raise HTTPException(404, "Not found")
    event.verification_status = "failed"
    db.add(AuditLog(user_id=user.id, action="reject_face", resource_type="attendance", resource_id=event_id))
    db.commit()
    db.refresh(event)
    return enrich_attendance(db, [event])[0]
