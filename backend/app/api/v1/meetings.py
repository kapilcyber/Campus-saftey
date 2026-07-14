from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import Meeting, MeetingParticipant, Room, SeatReservation
from app.schemas import MeetingCreate, MeetingOut
from app.services.room_layout_service import booked_seats, reserve_seats

router = APIRouter(prefix="/meetings", tags=["meetings"])


def _meeting_out(meeting: Meeting, db: Session) -> MeetingOut:
    seats = (
        db.query(SeatReservation.seat_label)
        .filter(SeatReservation.meeting_id == meeting.id)
        .all()
    )
    out = MeetingOut.model_validate(meeting)
    out.seat_labels = [s[0] for s in seats]
    return out


def _times_overlap(start_a: str, end_a: str, start_b: str, end_b: str) -> bool:
    return start_a < end_b and start_b < end_a


@router.get("", response_model=list[MeetingOut])
def list_meetings(
    status: str | None = None,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty", "security")),
):
    q = db.query(Meeting).order_by(Meeting.date.desc())
    if status:
        q = q.filter(Meeting.status == status)
    meetings = q.limit(200).all()
    return [_meeting_out(m, db) for m in meetings]


@router.post("", response_model=MeetingOut)
def create_meeting(
    body: MeetingCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    room = db.query(Room).filter(Room.id == body.room_id).first()
    if not room:
        raise HTTPException(400, "Room not found")

    day_start = datetime.combine(body.date, datetime.min.time(), tzinfo=timezone.utc)
    conflicts = (
        db.query(Meeting)
        .filter(
            Meeting.room_id == body.room_id,
            Meeting.date == day_start,
            Meeting.status.in_(["scheduled", "ongoing"]),
        )
        .all()
    )
    for m in conflicts:
        if _times_overlap(body.start_time, body.end_time, m.start_time, m.end_time):
            if not body.seat_labels:
                raise HTTPException(400, "Room has a conflicting booking at this time")
            taken = booked_seats(db, body.room_id, body.date, body.start_time, body.end_time)
            overlap = set(body.seat_labels) & taken
            if overlap:
                raise HTTPException(400, f"Seats already booked: {', '.join(sorted(overlap))}")

    if body.seat_labels:
        taken = booked_seats(db, body.room_id, body.date, body.start_time, body.end_time)
        overlap = set(body.seat_labels) & taken
        if overlap:
            raise HTTPException(400, f"Seats already booked: {', '.join(sorted(overlap))}")

    meeting = Meeting(
        title=body.title,
        purpose=body.purpose,
        host_staff_id=body.host_staff_id,
        department=body.department,
        room_id=body.room_id,
        date=day_start,
        start_time=body.start_time,
        end_time=body.end_time,
        status="scheduled",
    )
    db.add(meeting)
    db.flush()
    for pid in body.participant_ids:
        db.add(MeetingParticipant(meeting_id=meeting.id, person_type="student", person_id=pid))
    if body.seat_labels:
        try:
            reserve_seats(db, body.room_id, meeting.id, body.seat_labels, body.date, body.start_time, body.end_time)
        except ValueError as e:
            raise HTTPException(400, str(e)) from e
    room.status = "reserved" if body.seat_labels else "reserved"
    db.commit()
    db.refresh(meeting)
    return _meeting_out(meeting, db)


@router.put("/{meeting_id}/status")
def update_meeting_status(
    meeting_id: UUID,
    status: str,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(404, "Not found")
    meeting.status = status
    if meeting.room_id:
        room = db.query(Room).filter(Room.id == meeting.room_id).first()
        if room:
            if status == "ongoing":
                room.status = "occupied"
            elif status in ("completed", "cancelled"):
                room.status = "available"
    db.commit()
    return {"status": status}
