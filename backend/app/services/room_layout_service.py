"""Campus-specific room layout generation and seat availability."""

from __future__ import annotations

import math
from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import Meeting, Room, SeatReservation

CATEGORY_TEMPLATES: dict[str, str] = {
    "classroom": "classroom_rows",
    "seminar_hall": "classroom_rows",
    "computer_lab": "lab_benches",
    "meeting_room": "meeting_table",
    "faculty_meeting": "meeting_table",
    "admin_meeting": "meeting_table",
    "library_discussion": "discussion_circle",
    "auditorium": "auditorium_tiered",
    "assembly_hall": "auditorium_tiered",
    "conference_hall": "auditorium_tiered",
}


def _row_label(index: int) -> str:
    label = ""
    n = index
    while True:
        label = chr(65 + (n % 26)) + label
        n = n // 26 - 1
        if n < 0:
            break
    return label


def _parse_seat_label(label: str) -> tuple[str, int]:
    row = "".join(ch for ch in label if ch.isalpha())
    col_str = "".join(ch for ch in label if ch.isdigit())
    return row, int(col_str) if col_str else 0


def resolve_template(category: str, capacity: int) -> str:
    if category == "library_discussion" and capacity > 10:
        return "meeting_table"
    return CATEGORY_TEMPLATES.get(category, "classroom_rows")


def classroom_layout(capacity: int) -> dict[str, Any]:
    cols = min(8, max(4, math.ceil(math.sqrt(capacity * 1.2))))
    rows = math.ceil(capacity / cols)
    aisles = [cols // 2] if cols >= 6 else []
    seats: list[str] = []
    count = 0
    for r in range(rows):
        for c in range(1, cols + 1):
            if count >= capacity:
                break
            seats.append(f"{_row_label(r)}{c}")
            count += 1
    return {
        "template": "classroom_rows",
        "layout_type": "classroom",
        "front": "whiteboard",
        "rows": rows,
        "cols": cols,
        "aisles": aisles,
        "blocked": [],
        "seat_labels": seats,
    }


def lab_layout(capacity: int) -> dict[str, Any]:
    benches_per_row = min(5, max(2, math.ceil(math.sqrt(capacity / 2))))
    benches = math.ceil(capacity / 2)
    rows = math.ceil(benches / benches_per_row)
    seats: list[str] = []
    bench_num = 1
    for _ in range(benches):
        if len(seats) >= capacity:
            break
        seats.append(f"B{bench_num}A")
        if len(seats) < capacity:
            seats.append(f"B{bench_num}B")
        bench_num += 1
    return {
        "template": "lab_benches",
        "layout_type": "lab",
        "front": "instructor_station",
        "rows": rows,
        "cols": benches_per_row * 2,
        "benches_per_row": benches_per_row,
        "aisles": [],
        "blocked": [],
        "seat_labels": seats,
    }


def meeting_layout(capacity: int) -> dict[str, Any]:
    top = max(1, math.ceil(capacity * 0.35))
    bottom = max(1, math.ceil(capacity * 0.35))
    remaining = max(0, capacity - top - bottom)
    left = remaining // 2
    right = remaining - left
    seats: list[str] = []
    for i in range(1, top + 1):
        seats.append(f"T{i}")
    for i in range(1, right + 1):
        seats.append(f"R{i}")
    for i in range(1, bottom + 1):
        seats.append(f"B{i}")
    for i in range(1, left + 1):
        seats.append(f"L{i}")
    return {
        "template": "meeting_table",
        "layout_type": "meeting",
        "front": "presentation_screen",
        "rows": 0,
        "cols": 0,
        "aisles": [],
        "blocked": [],
        "seat_labels": seats[:capacity],
        "sides": {"top": top, "bottom": bottom, "left": left, "right": right},
    }


def discussion_layout(capacity: int) -> dict[str, Any]:
    n = min(capacity, 12)
    seats = [f"C{i}" for i in range(1, n + 1)]
    return {
        "template": "discussion_circle",
        "layout_type": "discussion",
        "front": "facilitator",
        "rows": 1,
        "cols": n,
        "aisles": [],
        "blocked": [],
        "seat_labels": seats,
    }


def auditorium_layout(capacity: int) -> dict[str, Any]:
    base_cols = max(6, min(12, math.ceil(math.sqrt(capacity * 0.9))))
    seats: list[str] = []
    row_num = 0
    while len(seats) < capacity:
        row_letter = _row_label(row_num)
        row_cols = min(base_cols + (row_num // 2), base_cols + 6)
        for c in range(1, row_cols + 1):
            if len(seats) >= capacity:
                break
            seats.append(f"{row_letter}{c}")
        row_num += 1
    max_cols = max((_parse_seat_label(s)[1] for s in seats), default=base_cols)
    return {
        "template": "auditorium_tiered",
        "layout_type": "auditorium",
        "front": "stage",
        "rows": row_num,
        "cols": max_cols,
        "aisles": [max_cols // 2] if max_cols >= 8 else [],
        "blocked": [],
        "seat_labels": seats,
    }


def layout_for_category(category: str, capacity: int) -> dict[str, Any]:
    template = resolve_template(category, capacity)
    builders = {
        "classroom_rows": classroom_layout,
        "lab_benches": lab_layout,
        "meeting_table": meeting_layout,
        "discussion_circle": discussion_layout,
        "auditorium_tiered": auditorium_layout,
    }
    return builders[template](capacity)


def default_layout(capacity: int, layout_type: str = "classroom") -> dict[str, Any]:
    category_map = {
        "theater": "auditorium",
        "classroom": "classroom",
        "lab": "computer_lab",
        "meeting": "meeting_room",
        "discussion": "library_discussion",
        "auditorium": "auditorium",
    }
    return layout_for_category(category_map.get(layout_type, "classroom"), capacity)


def _seat_type_for_template(template: str) -> str:
    return {
        "classroom_rows": "desk",
        "lab_benches": "pc",
        "meeting_table": "chair",
        "discussion_circle": "chair",
        "auditorium_tiered": "seat",
    }.get(template, "seat")


def ensure_layout(room: Room) -> dict[str, Any]:
    cfg = room.layout_config or {}
    expected = resolve_template(room.category, room.capacity or 30)
    if cfg.get("seat_labels") and cfg.get("template") == expected:
        return cfg
    layout = layout_for_category(room.category, room.capacity or 30)
    room.layout_config = layout
    return layout


def _times_overlap(start_a: str, end_a: str, start_b: str, end_b: str) -> bool:
    return start_a < end_b and start_b < end_a


def booked_seats(
    db: Session,
    room_id: UUID,
    on_date: date,
    start_time: str,
    end_time: str,
    exclude_meeting_id: UUID | None = None,
) -> set[str]:
    day_start = datetime.combine(on_date, datetime.min.time(), tzinfo=timezone.utc)
    meetings = (
        db.query(Meeting)
        .filter(
            Meeting.room_id == room_id,
            Meeting.date == day_start,
            Meeting.status.in_(["scheduled", "ongoing"]),
        )
        .all()
    )
    meeting_ids: list[UUID] = []
    for m in meetings:
        if exclude_meeting_id and m.id == exclude_meeting_id:
            continue
        if _times_overlap(start_time, end_time, m.start_time, m.end_time):
            meeting_ids.append(m.id)
    if not meeting_ids:
        return set()
    rows = (
        db.query(SeatReservation.seat_label)
        .filter(
            SeatReservation.room_id == room_id,
            SeatReservation.meeting_id.in_(meeting_ids),
        )
        .all()
    )
    return {r[0] for r in rows}


def build_layout_response(
    db: Session,
    room: Room,
    on_date: date,
    start_time: str,
    end_time: str,
) -> dict[str, Any]:
    layout = ensure_layout(room)
    blocked = set(layout.get("blocked") or [])
    taken = booked_seats(db, room.id, on_date, start_time, end_time)
    template = layout.get("template", "classroom_rows")
    seat_type = _seat_type_for_template(template)
    seats = []
    for label in layout.get("seat_labels", []):
        row, col = _parse_seat_label(label)
        if label in blocked:
            status = "blocked"
        elif label in taken:
            status = "booked"
        else:
            status = "available"
        seats.append({
            "label": label,
            "row": row,
            "col": col,
            "status": status,
            "seat_type": seat_type,
        })
    return {
        "room_id": str(room.id),
        "room_name": room.name,
        "capacity": room.capacity,
        "template": template,
        "layout_type": layout.get("layout_type", "classroom"),
        "front": layout.get("front", "whiteboard"),
        "rows": layout.get("rows", 0),
        "cols": layout.get("cols", 0),
        "aisles": layout.get("aisles", []),
        "benches_per_row": layout.get("benches_per_row"),
        "sides": layout.get("sides"),
        "date": on_date.isoformat(),
        "start_time": start_time,
        "end_time": end_time,
        "seats": seats,
        "available_count": sum(1 for s in seats if s["status"] == "available"),
        "booked_count": sum(1 for s in seats if s["status"] == "booked"),
    }


def reserve_seats(
    db: Session,
    room_id: UUID,
    meeting_id: UUID,
    seat_labels: list[str],
    on_date: date,
    start_time: str,
    end_time: str,
) -> None:
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise ValueError("Room not found")
    ensure_layout(room)
    valid = set(room.layout_config.get("seat_labels", []))
    blocked = set(room.layout_config.get("blocked") or [])
    taken = booked_seats(db, room_id, on_date, start_time, end_time)
    for label in seat_labels:
        if label not in valid:
            raise ValueError(f"Invalid seat: {label}")
        if label in blocked:
            raise ValueError(f"Seat {label} is blocked")
        if label in taken:
            raise ValueError(f"Seat {label} is already booked")
    for label in seat_labels:
        db.add(
            SeatReservation(
                room_id=room_id,
                meeting_id=meeting_id,
                seat_label=label,
            )
        )
