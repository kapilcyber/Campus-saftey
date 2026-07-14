from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


# --- Student ---
class StudentCreate(BaseModel):
    roll_number: str
    full_name: str
    enrollment_number: str | None = None
    department: str | None = None
    class_name: str | None = None
    branch: str | None = None
    course: str | None = None
    semester: str | None = None
    section: str | None = None
    building: str | None = None
    email: str | None = None


class StudentOut(BaseModel):
    id: UUID
    roll_number: str
    enrollment_number: str | None = None
    full_name: str
    department: str | None = None
    class_name: str | None = None
    branch: str | None = None
    course: str | None = None
    semester: str | None = None
    section: str | None = None
    building: str | None = None
    email: str | None = None
    photo_url: str | None = None
    is_active: bool
    enrolled_at: datetime | None = None

    model_config = {"from_attributes": True}


# --- Attendance ---
class AttendanceManual(BaseModel):
    person_id: UUID
    person_type: str
    zone_id: UUID
    status: str = "present"
    notes: str | None = None


class AttendanceOut(BaseModel):
    id: UUID
    person_id: UUID
    person_type: str
    zone_id: UUID | None = None
    camera_id: UUID | None = None
    status: str
    confidence: float | None = None
    method: str | None = None
    verification_status: str | None = None
    time_in: datetime | None = None
    time_out: datetime | None = None
    duration_minutes: int | None = None
    building: str | None = None
    location_name: str | None = None
    event_at: datetime
    notes: str | None = None
    person_name: str | None = None
    roll_number: str | None = None
    enrollment_number: str | None = None
    department: str | None = None
    class_name: str | None = None
    section: str | None = None
    photo_url: str | None = None
    camera_name: str | None = None
    zone_name: str | None = None

    model_config = {"from_attributes": True}


# --- Visitor ---
class VisitorRegister(BaseModel):
    full_name: str
    purpose: str | None = None
    host_name: str | None = None
    host_staff_id: UUID | None = None
    department: str | None = None
    mobile: str | None = None
    email: str | None = None
    gov_id_type: str | None = None
    gov_id_number: str | None = None
    badge_hours: int = 8


class VisitorOut(BaseModel):
    id: UUID
    full_name: str
    purpose: str | None = None
    host_name: str | None = None
    host_staff_id: UUID | None = None
    department: str | None = None
    mobile: str | None = None
    email: str | None = None
    gov_id_type: str | None = None
    gov_id_number: str | None = None
    photo_url: str | None = None
    verification_status: str | None = None
    approval_status: str | None = None
    visit_status: str | None = None
    status: str
    checkin_at: datetime | None = None
    checkout_at: datetime | None = None
    expected_checkout_at: datetime | None = None
    badge_expires_at: datetime | None = None
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class VisitorCheckin(BaseModel):
    full_name: str
    purpose: str | None = None
    host_name: str | None = None
    badge_hours: int = 8


# --- Camera ---
class CameraCreate(BaseModel):
    external_id: str
    name: str
    rtsp_url: str
    zone_external_id: str
    camera_type: str = "indoor"
    building: str | None = None
    floor: str | None = None
    location_name: str | None = None
    room_id: UUID | None = None
    enabled_modules: list[str] = Field(default_factory=list)
    fps_target: int = 5


class CameraUpdate(BaseModel):
    name: str | None = None
    rtsp_url: str | None = None
    zone_external_id: str | None = None
    camera_type: str | None = None
    building: str | None = None
    floor: str | None = None
    location_name: str | None = None
    room_id: UUID | None = None
    enabled_modules: list[str] | None = None
    fps_target: int | None = None


class CameraOut(BaseModel):
    id: UUID
    external_id: str
    name: str
    rtsp_url: str
    camera_type: str | None = None
    building: str | None = None
    floor: str | None = None
    location_name: str | None = None
    zone_id: UUID | None = None
    room_id: UUID | None = None
    enabled_modules: list[str] | None = None
    fps_target: int
    status: str
    approval_status: str | None = None
    is_active: bool = True
    last_seen_at: datetime | None = None
    frame_rate: float | None = None
    consecutive_failures: int | None = None

    model_config = {"from_attributes": True}


class CameraHealthOut(BaseModel):
    total: int
    online: int
    offline: int
    degraded: int
    pending_approval: int


# --- Room ---
class RoomCreate(BaseModel):
    name: str
    category: str
    building: str | None = None
    floor: str | None = None
    capacity: int = 30
    zone_id: UUID | None = None
    layout_type: str | None = None


class RoomUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    building: str | None = None
    floor: str | None = None
    capacity: int | None = None
    status: str | None = None
    zone_id: UUID | None = None
    layout_config: dict[str, Any] | None = None


class RoomOut(BaseModel):
    id: UUID
    name: str
    category: str
    building: str | None = None
    floor: str | None = None
    capacity: int
    status: str
    zone_id: UUID | None = None
    layout_config: dict[str, Any] | None = None
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class RoomLayoutSeat(BaseModel):
    label: str
    row: str
    col: int
    status: str
    seat_type: str = "seat"


class RoomLayoutOut(BaseModel):
    room_id: str
    room_name: str
    capacity: int
    template: str = "classroom_rows"
    layout_type: str
    front: str = "whiteboard"
    rows: int
    cols: int
    aisles: list[int]
    benches_per_row: int | None = None
    sides: dict[str, int] | None = None
    date: str
    start_time: str
    end_time: str
    seats: list[RoomLayoutSeat]
    available_count: int
    booked_count: int


class RoomLayoutUpdate(BaseModel):
    rows: int | None = None
    cols: int | None = None
    aisles: list[int] | None = None
    blocked: list[str] | None = None
    layout_type: str | None = None


class RoomCameraAssign(BaseModel):
    camera_id: UUID


# --- Meeting ---
class MeetingCreate(BaseModel):
    title: str
    purpose: str | None = None
    host_staff_id: UUID | None = None
    department: str | None = None
    room_id: UUID
    date: date
    start_time: str
    end_time: str
    participant_ids: list[UUID] = Field(default_factory=list)
    seat_labels: list[str] = Field(default_factory=list)


class MeetingOut(BaseModel):
    id: UUID
    title: str
    purpose: str | None = None
    host_staff_id: UUID | None = None
    department: str | None = None
    room_id: UUID | None = None
    date: datetime
    start_time: str
    end_time: str
    status: str
    seat_labels: list[str] = Field(default_factory=list)
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


# --- Approval ---
class ApprovalOut(BaseModel):
    id: UUID
    entity_type: str
    entity_id: UUID
    status: str
    requested_by: UUID | None = None
    reviewed_by: UUID | None = None
    reviewed_at: datetime | None = None
    notes: str | None = None
    metadata_json: dict[str, Any] | None = None
    created_at: datetime | None = None

    model_config = {"from_attributes": True}


class ApprovalAction(BaseModel):
    notes: str | None = None


# --- Notification ---
class NotificationOut(BaseModel):
    id: UUID
    type: str
    title: str
    body: str | None = None
    entity_type: str | None = None
    entity_id: UUID | None = None
    read_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Library ---
class LibraryVisitOut(BaseModel):
    id: UUID
    student_id: UUID
    entry_time: datetime
    exit_time: datetime | None = None
    duration_minutes: int | None = None
    student_name: str | None = None
    roll_number: str | None = None

    model_config = {"from_attributes": True}


class LibraryOccupancyOut(BaseModel):
    current_count: int
    max_occupancy: int
    zone_name: str | None = None


class LibraryAnalyticsOut(BaseModel):
    total_visits_today: int
    current_occupancy: int
    peak_hour: str | None = None
    avg_duration_minutes: float | None = None


# --- Compliance ---
class RetentionPolicyOut(BaseModel):
    id: UUID
    resource_type: str
    retention_days: int
    action: str
    is_active: bool

    model_config = {"from_attributes": True}


class RetentionPolicyUpdate(BaseModel):
    retention_days: int
    action: str = "delete"
    is_active: bool = True


class ConsentCreate(BaseModel):
    person_type: str
    person_id: UUID
    consent_type: str
    ip_address: str | None = None


class ConsentOut(BaseModel):
    id: UUID
    person_type: str
    person_id: UUID
    consent_type: str
    granted_at: datetime
    revoked_at: datetime | None = None

    model_config = {"from_attributes": True}


class DataAccessLogOut(BaseModel):
    id: UUID
    user_id: UUID | None = None
    resource_type: str
    resource_id: UUID | None = None
    action: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ErasureRequest(BaseModel):
    person_type: str
    person_id: UUID


# --- Dashboard ---
class AttendanceKpis(BaseModel):
    present: int
    absent: int
    late: int
    total_students: int


class VisitorKpis(BaseModel):
    active: int
    pending_approvals: int
    inside_campus: int


class RoomKpis(BaseModel):
    available: int
    occupied: int
    ongoing_meetings: int
    upcoming_meetings: int


class CameraKpis(BaseModel):
    active: int
    offline: int
    degraded: int
    total: int


class SecurityKpis(BaseModel):
    active_alerts: int
    crowd_alerts: int
    fire_alerts: int
    unknown_faces: int
    restricted_violations: int
