from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import Alert, ApprovalRequest, AttendanceEvent, Camera, Meeting, Room, Student, Visitor
from app.schemas import AttendanceKpis, CameraKpis, RoomKpis, SecurityKpis, VisitorKpis

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/attendance-kpis", response_model=AttendanceKpis)
def attendance_kpis(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty", "security")),
):
    today = datetime.now(timezone.utc).date()
    events = (
        db.query(AttendanceEvent)
        .filter(func.date(AttendanceEvent.event_at) == today, AttendanceEvent.person_type == "student")
        .all()
    )
    present = len({e.person_id for e in events if e.status == "present"})
    late = len({e.person_id for e in events if e.status == "late"})
    total = db.query(Student).filter(Student.is_active.is_(True)).count()
    return AttendanceKpis(present=present, absent=max(0, total - present - late), late=late, total_students=total)


@router.get("/visitor-kpis", response_model=VisitorKpis)
def visitor_kpis(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    active = db.query(Visitor).filter(Visitor.visit_status == "checked_in").count()
    pending = db.query(ApprovalRequest).filter(
        ApprovalRequest.entity_type == "visitor", ApprovalRequest.status == "pending"
    ).count()
    inside = db.query(Visitor).filter(Visitor.status == "active", Visitor.visit_status == "checked_in").count()
    return VisitorKpis(active=active, pending_approvals=pending, inside_campus=inside)


@router.get("/room-kpis", response_model=RoomKpis)
def room_kpis(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security", "faculty")),
):
    available = db.query(Room).filter(Room.status == "available").count()
    occupied = db.query(Room).filter(Room.status == "occupied").count()
    ongoing = db.query(Meeting).filter(Meeting.status == "ongoing").count()
    upcoming = db.query(Meeting).filter(Meeting.status == "scheduled").count()
    return RoomKpis(available=available, occupied=occupied, ongoing_meetings=ongoing, upcoming_meetings=upcoming)


@router.get("/camera-kpis", response_model=CameraKpis)
def camera_kpis(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    total = db.query(Camera).count()
    online = db.query(Camera).filter(Camera.status == "online", Camera.is_active.is_(True)).count()
    offline = db.query(Camera).filter(Camera.status == "offline").count()
    degraded = db.query(Camera).filter(Camera.status == "degraded").count()
    return CameraKpis(active=online, offline=offline, degraded=degraded, total=total)


@router.get("/security-kpis", response_model=SecurityKpis)
def security_kpis(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "security")),
):
    active = db.query(Alert).filter(Alert.status == "open").count()
    crowd = db.query(Alert).filter(Alert.status == "open", Alert.alert_type == "crowd_threshold").count()
    fire = db.query(Alert).filter(Alert.status == "open", Alert.alert_type.in_(["fire", "smoke"])).count()
    unknown = db.query(Alert).filter(Alert.status == "open", Alert.alert_type == "unknown_face").count()
    restricted = db.query(Alert).filter(Alert.status == "open", Alert.alert_type == "restricted_zone").count()
    return SecurityKpis(
        active_alerts=active,
        crowd_alerts=crowd,
        fire_alerts=fire,
        unknown_faces=unknown,
        restricted_violations=restricted,
    )
