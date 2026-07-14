from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import LibraryVisit, Student, Zone
from app.schemas import LibraryAnalyticsOut, LibraryOccupancyOut, LibraryVisitOut
from app.services.crowd_service import CrowdService

router = APIRouter(prefix="/library", tags=["library"])


def _library_zone(db: Session) -> Zone | None:
    return db.query(Zone).filter(Zone.zone_type == "library").first()


@router.get("/visits", response_model=list[LibraryVisitOut])
def list_visits(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    visits = (
        db.query(LibraryVisit)
        .order_by(LibraryVisit.entry_time.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    result = []
    for v in visits:
        out = LibraryVisitOut.model_validate(v)
        student = db.query(Student).filter(Student.id == v.student_id).first()
        if student:
            out.student_name = student.full_name
            out.roll_number = student.roll_number
        result.append(out)
    return result


@router.get("/occupancy", response_model=LibraryOccupancyOut)
def library_occupancy(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty", "security")),
):
    zone = _library_zone(db)
    if not zone:
        open_visits = db.query(LibraryVisit).filter(LibraryVisit.exit_time.is_(None)).count()
        return LibraryOccupancyOut(current_count=open_visits, max_occupancy=100, zone_name="Library")
    occ = CrowdService(db).get_zone_occupancy(str(zone.id))
    return LibraryOccupancyOut(
        current_count=occ.get("current_count", 0),
        max_occupancy=occ.get("max_occupancy", zone.max_occupancy),
        zone_name=zone.name,
    )


@router.get("/analytics", response_model=LibraryAnalyticsOut)
def library_analytics(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    today = datetime.now(timezone.utc).date()
    visits_today = (
        db.query(LibraryVisit)
        .filter(func.date(LibraryVisit.entry_time) == today)
        .all()
    )
    open_count = db.query(LibraryVisit).filter(LibraryVisit.exit_time.is_(None)).count()
    durations = [v.duration_minutes for v in visits_today if v.duration_minutes]
    avg = sum(durations) / len(durations) if durations else None
    return LibraryAnalyticsOut(
        total_visits_today=len(visits_today),
        current_occupancy=open_count,
        peak_hour="14:00",
        avg_duration_minutes=avg,
    )
