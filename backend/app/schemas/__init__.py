from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    username: str
    password: str


from app.schemas.extended import *  # noqa: F401, F403
from app.schemas.extended import (
    ApprovalAction,
    ApprovalOut,
    AttendanceKpis,
    AttendanceManual,
    AttendanceOut,
    CameraCreate,
    CameraHealthOut,
    CameraKpis,
    CameraOut,
    CameraUpdate,
    ConsentCreate,
    ConsentOut,
    DataAccessLogOut,
    ErasureRequest,
    LibraryAnalyticsOut,
    LibraryOccupancyOut,
    LibraryVisitOut,
    MeetingCreate,
    MeetingOut,
    NotificationOut,
    RetentionPolicyOut,
    RetentionPolicyUpdate,
    RoomCameraAssign,
    RoomCreate,
    RoomKpis,
    RoomOut,
    RoomUpdate,
    SecurityKpis,
    StudentCreate,
    StudentOut,
    VisitorCheckin,
    VisitorKpis,
    VisitorOut,
    VisitorRegister,
)

class StaffCreate(BaseModel):
    employee_id: str
    full_name: str
    department: str | None = None
    role: str | None = None
    email: str | None = None


class StaffOut(BaseModel):
    id: UUID
    employee_id: str
    full_name: str
    department: str | None
    role: str | None
    is_active: bool

    model_config = {"from_attributes": True}


class ZoneCreate(BaseModel):
    external_id: str
    name: str
    zone_type: str
    polygon_coords: list[list[float]]
    max_occupancy: int = 50
    is_restricted: bool = False
    allowed_roles: list[str] = Field(default_factory=list)


class ZoneOut(BaseModel):
    id: UUID
    external_id: str
    name: str
    zone_type: str
    max_occupancy: int
    is_restricted: bool

    model_config = {"from_attributes": True}


class AlertOut(BaseModel):
    id: UUID
    alert_type: str
    severity: str
    message: str
    status: str
    camera_id: UUID | None
    zone_id: UUID | None
    created_at: datetime
    metadata_json: dict[str, Any] | None = None

    model_config = {"from_attributes": True}


class IncidentCreate(BaseModel):
    alert_id: UUID | None = None
    title: str
    description: str | None = None
    assigned_to: UUID | None = None


class IncidentOut(BaseModel):
    id: UUID
    alert_id: UUID | None
    title: str
    description: str | None
    status: str
    created_at: datetime
    resolved_at: datetime | None = None

    model_config = {"from_attributes": True}


class TimetableCreate(BaseModel):
    zone_id: UUID
    course_name: str
    day_of_week: int
    start_time: str
    end_time: str


class AuditLogOut(BaseModel):
    id: UUID
    action: str
    resource_type: str | None
    resource_id: UUID | None
    details: dict[str, Any] | None
    created_at: datetime

    model_config = {"from_attributes": True}


class HealthOut(BaseModel):
    status: str
    database: str
    redis: str
    yolo: str
    deepface: str
    pipeline_detection: bool = False
    pipeline_face: bool = False
    pipeline_alerts: bool = False
