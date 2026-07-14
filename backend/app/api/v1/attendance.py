from datetime import date, datetime, timezone
from io import StringIO
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models import AttendanceEvent, AuditLog, Student, TimetableSession
from app.schemas import AttendanceManual, AttendanceOut, TimetableCreate
from app.services.attendance_query_service import enrich_attendance
from app.services.attendance_service import AttendanceService

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.get("/sessions", response_model=list[AttendanceOut])
def list_sessions(
    zone_id: UUID | None = None,
    event_date: date | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
    department: str | None = None,
    class_name: str | None = None,
    section: str | None = None,
    search: str | None = None,
    person_type: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "faculty", "security")),
):
    q = db.query(AttendanceEvent).order_by(AttendanceEvent.event_at.desc())
    if zone_id:
        q = q.filter(AttendanceEvent.zone_id == zone_id)
    if event_date:
        q = q.filter(AttendanceEvent.event_at >= datetime.combine(event_date, datetime.min.time(), tzinfo=timezone.utc))
    if date_from:
        q = q.filter(AttendanceEvent.event_at >= datetime.combine(date_from, datetime.min.time(), tzinfo=timezone.utc))
    if date_to:
        q = q.filter(AttendanceEvent.event_at <= datetime.combine(date_to, datetime.max.time(), tzinfo=timezone.utc))
    if status:
        q = q.filter(AttendanceEvent.status == status)
    if person_type:
        q = q.filter(AttendanceEvent.person_type == person_type)
    if department or class_name or section or search:
        sq = db.query(Student.id)
        if department:
            sq = sq.filter(Student.department == department)
        if class_name:
            sq = sq.filter(Student.class_name == class_name)
        if section:
            sq = sq.filter(Student.section == section)
        if search:
            sq = sq.filter(
                or_(
                    Student.full_name.ilike(f"%{search}%"),
                    Student.roll_number.ilike(f"%{search}%"),
                    Student.enrollment_number.ilike(f"%{search}%"),
                )
            )
        student_ids = [r[0] for r in sq.all()]
        q = q.filter(AttendanceEvent.person_id.in_(student_ids), AttendanceEvent.person_type == "student")
    if user.role == "faculty" and department is None and not search:
        pass
    events = q.offset(skip).limit(limit).all()
    return enrich_attendance(db, events)


@router.get("/student/{student_id}/history", response_model=list[AttendanceOut])
def student_attendance_history(
    student_id: UUID,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    events = (
        db.query(AttendanceEvent)
        .filter(AttendanceEvent.person_id == student_id, AttendanceEvent.person_type == "student")
        .order_by(AttendanceEvent.event_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return enrich_attendance(db, events)


@router.get("/export")
def export_attendance(
    zone_id: UUID | None = None,
    event_date: date | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "faculty")),
):
    events = list_sessions(
        zone_id=zone_id,
        event_date=event_date,
        status=status,
        db=db,
        user=user,
        skip=0,
        limit=500,
    )
    buf = StringIO()
    buf.write("name,roll,enrollment,status,time_in,time_out,duration,method,verification,location\n")
    for e in events:
        buf.write(
            f"{e.person_name or ''},{e.roll_number or ''},{e.enrollment_number or ''},{e.status},"
            f"{e.time_in or e.event_at},{e.time_out or ''},{e.duration_minutes or ''},"
            f"{e.method or ''},{e.verification_status or ''},{e.location_name or ''}\n"
        )
    db.add(
        AuditLog(
            user_id=user.id,
            action="export_attendance",
            resource_type="attendance",
            details={"count": len(events)},
        )
    )
    db.commit()
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=attendance.csv"},
    )


@router.post("/manual", response_model=AttendanceOut)
def manual_attendance(
    body: AttendanceManual,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "faculty")),
):
    record = AttendanceService(db).manual_mark(
        body.person_id, body.person_type, body.zone_id, body.status, body.notes
    )
    return enrich_attendance(db, [record])[0]


@router.post("/timetable")
def create_timetable(
    body: TimetableCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    session = TimetableSession(**body.model_dump())
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"id": str(session.id)}
