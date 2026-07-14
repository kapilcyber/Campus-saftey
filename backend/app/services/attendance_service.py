"""Attendance rules from face events and timetable."""

from __future__ import annotations

from datetime import datetime, time, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.events.publisher import publish_event
from app.models import AttendanceEvent, LibraryVisit, Student, TimetableSession, Zone


class AttendanceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._recent: dict[str, datetime] = {}

    def handle_face_event(self, event: dict[str, Any]) -> AttendanceEvent | LibraryVisit | None:
        if event.get("is_unknown"):
            return None
        person_id = event.get("person_id")
        person_type = event.get("person_type")
        zone_id = event.get("zone_id")
        camera_id = event.get("camera_id")
        if not person_id or person_type not in ("student", "staff"):
            return None

        now = datetime.now(timezone.utc)
        dedupe_key = f"{person_id}:{zone_id}"
        last = self._recent.get(dedupe_key)
        if last and (now - last).total_seconds() < 60:
            return None

        zone = self.db.query(Zone).filter(Zone.id == UUID(zone_id)).first() if zone_id else None
        if zone and zone.zone_type == "library" and person_type == "student":
            return self._handle_library_visit(UUID(person_id), UUID(camera_id) if camera_id else None, now)

        if zone_id and not self._in_session(UUID(zone_id)):
            status = "present_outside_session"
        else:
            status = self._attendance_status(zone_id)

        confidence = event.get("confidence")
        verification = "verified" if confidence and confidence >= 0.75 else "pending"
        building = event.get("building")
        location_name = zone.name if zone else None

        existing = (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.person_id == UUID(person_id),
                AttendanceEvent.zone_id == (UUID(zone_id) if zone_id else None),
                AttendanceEvent.time_out.is_(None),
            )
            .order_by(AttendanceEvent.event_at.desc())
            .first()
        )

        if existing and existing.time_in:
            existing.time_out = now
            existing.duration_minutes = int((now - existing.time_in).total_seconds() / 60)
            self.db.commit()
            self.db.refresh(existing)
            self._recent[dedupe_key] = now
            return existing

        record = AttendanceEvent(
            person_id=UUID(person_id),
            person_type=person_type,
            zone_id=UUID(zone_id) if zone_id else None,
            camera_id=UUID(camera_id) if camera_id else None,
            status=status,
            confidence=confidence,
            method="face_recognition",
            verification_status=verification,
            time_in=now,
            building=building,
            location_name=location_name,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        self._recent[dedupe_key] = now

        publish_event(
            "attendance",
            {
                "student_id": person_id if person_type == "student" else None,
                "person_id": person_id,
                "person_type": person_type,
                "zone_id": zone_id,
                "status": status,
                "timestamp": record.event_at.isoformat(),
            },
        )
        return record

    def _handle_library_visit(self, student_id: UUID, camera_id: UUID | None, now: datetime) -> LibraryVisit:
        open_visit = (
            self.db.query(LibraryVisit)
            .filter(LibraryVisit.student_id == student_id, LibraryVisit.exit_time.is_(None))
            .first()
        )
        if open_visit:
            open_visit.exit_time = now
            open_visit.duration_minutes = int((now - open_visit.entry_time).total_seconds() / 60)
            if camera_id:
                open_visit.camera_id_out = camera_id
            self.db.commit()
            self.db.refresh(open_visit)
            return open_visit
        visit = LibraryVisit(student_id=student_id, entry_time=now, camera_id_in=camera_id)
        self.db.add(visit)
        self.db.commit()
        self.db.refresh(visit)
        return visit

    def manual_mark(
        self,
        person_id: UUID,
        person_type: str,
        zone_id: UUID,
        status: str = "present",
        notes: str | None = None,
    ) -> AttendanceEvent:
        now = datetime.now(timezone.utc)
        zone = self.db.query(Zone).filter(Zone.id == zone_id).first()
        record = AttendanceEvent(
            person_id=person_id,
            person_type=person_type,
            zone_id=zone_id,
            status=status,
            notes=notes,
            confidence=1.0,
            method="manual",
            verification_status="verified",
            time_in=now,
            location_name=zone.name if zone else None,
        )
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def _in_session(self, zone_id: UUID) -> bool:
        now = datetime.now(timezone.utc)
        dow = now.weekday()
        t_now = now.time()
        sessions = (
            self.db.query(TimetableSession)
            .filter(TimetableSession.zone_id == zone_id, TimetableSession.day_of_week == dow)
            .all()
        )
        if not sessions:
            return True
        for s in sessions:
            start = time.fromisoformat(s.start_time)
            end = time.fromisoformat(s.end_time)
            if start <= t_now <= end:
                return True
        return False

    def _attendance_status(self, zone_id: str | None) -> str:
        if not zone_id:
            return "present"
        now = datetime.now(timezone.utc)
        sessions = (
            self.db.query(TimetableSession)
            .filter(
                TimetableSession.zone_id == UUID(zone_id),
                TimetableSession.day_of_week == now.weekday(),
            )
            .all()
        )
        for s in sessions:
            start = time.fromisoformat(s.start_time)
            if now.time() > start:
                from datetime import timedelta

                late_cutoff = (datetime.combine(now.date(), start) + timedelta(minutes=15)).time()
                if now.time() > late_cutoff:
                    return "late"
        return "present"
