"""Attendance session enrichment helpers."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.models import AttendanceEvent, Camera, Staff, Student, Zone
from app.schemas import AttendanceOut


def enrich_attendance(db: Session, events: list[AttendanceEvent]) -> list[AttendanceOut]:
    if not events:
        return []
    student_ids = [e.person_id for e in events if e.person_type == "student"]
    staff_ids = [e.person_id for e in events if e.person_type == "staff"]
    zone_ids = [e.zone_id for e in events if e.zone_id]
    camera_ids = [e.camera_id for e in events if e.camera_id]

    students = {s.id: s for s in db.query(Student).filter(Student.id.in_(student_ids)).all()} if student_ids else {}
    staff = {s.id: s for s in db.query(Staff).filter(Staff.id.in_(staff_ids)).all()} if staff_ids else {}
    zones = {z.id: z for z in db.query(Zone).filter(Zone.id.in_(zone_ids)).all()} if zone_ids else {}
    cameras = {c.id: c for c in db.query(Camera).filter(Camera.id.in_(camera_ids)).all()} if camera_ids else {}

    result: list[AttendanceOut] = []
    for e in events:
        out = AttendanceOut.model_validate(e)
        if e.person_type == "student" and e.person_id in students:
            s = students[e.person_id]
            out.person_name = s.full_name
            out.roll_number = s.roll_number
            out.enrollment_number = s.enrollment_number
            out.department = s.department
            out.class_name = s.class_name
            out.section = s.section
            out.photo_url = s.photo_url
        elif e.person_type == "staff" and e.person_id in staff:
            out.person_name = staff[e.person_id].full_name
        if e.zone_id and e.zone_id in zones:
            out.zone_name = zones[e.zone_id].name
            if not out.location_name:
                out.location_name = zones[e.zone_id].name
        if e.camera_id and e.camera_id in cameras:
            out.camera_name = cameras[e.camera_id].name
            if not out.building:
                out.building = cameras[e.camera_id].building
        result.append(out)
    return result
