from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import AttendanceEvent, Student
from app.services.crowd_service import CrowdService

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/crowd")
def crowd_analytics(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    return CrowdService(db).analytics_summary()


@router.get("/attendance-summary")
def attendance_summary(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    rows = (
        db.query(AttendanceEvent.status, func.count(AttendanceEvent.id))
        .group_by(AttendanceEvent.status)
        .all()
    )
    return {"by_status": {status: count for status, count in rows}, "total_students": db.query(Student).count()}


@router.get("/attendance-trend")
def attendance_trend(
    days: int = 7,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    from datetime import datetime, timedelta, timezone

    result = []
    today = datetime.now(timezone.utc).date()
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        count = (
            db.query(AttendanceEvent)
            .filter(
                func.date(AttendanceEvent.event_at) == d,
                AttendanceEvent.status.in_(["present", "late"]),
            )
            .count()
        )
        result.append({"date": d.isoformat(), "present": count})
    return result
