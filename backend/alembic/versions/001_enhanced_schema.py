"""initial enhanced schema

Revision ID: 001_enhanced
Revises:
Create Date: 2026-06-25

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects import postgresql

revision: str = "001_enhanced"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

uuid = postgresql.UUID(as_uuid=True)


def _has_table(name: str) -> bool:
    return inspect(op.get_bind()).has_table(name)


def _has_column(table: str, column: str) -> bool:
    if not _has_table(table):
        return False
    cols = {c["name"] for c in inspect(op.get_bind()).get_columns(table)}
    return column in cols


def _add_column_if_missing(table: str, column: str, col_type) -> None:
    if not _has_column(table, column):
        op.add_column(table, sa.Column(column, col_type, nullable=True))


def _create_table_if_missing(name: str, *columns, **kwargs) -> None:
    if not _has_table(name):
        op.create_table(name, *columns, **kwargs)


def upgrade() -> None:
    for col, typ in [
        ("enrollment_number", sa.String(64)),
        ("class_name", sa.String(64)),
        ("branch", sa.String(128)),
        ("course", sa.String(128)),
        ("semester", sa.String(32)),
        ("section", sa.String(32)),
        ("building", sa.String(128)),
        ("photo_url", sa.String(512)),
    ]:
        _add_column_if_missing("students", col, typ)

    _create_table_if_missing(
        "student_face_embeddings",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("student_id", uuid, sa.ForeignKey("students.id"), nullable=False),
        sa.Column("angle", sa.String(32), nullable=False),
        sa.Column("embedding", sa.LargeBinary(), nullable=False),
        sa.Column("enrolled_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    for col, typ in [
        ("method", sa.String(32)),
        ("verification_status", sa.String(32)),
        ("time_in", sa.DateTime(timezone=True)),
        ("time_out", sa.DateTime(timezone=True)),
        ("duration_minutes", sa.Integer()),
        ("building", sa.String(128)),
        ("location_name", sa.String(255)),
    ]:
        _add_column_if_missing("attendance_events", col, typ)

    for col, typ in [
        ("mobile", sa.String(32)),
        ("email", sa.String(255)),
        ("gov_id_type", sa.String(64)),
        ("gov_id_number", sa.String(128)),
        ("photo_url", sa.String(512)),
        ("host_staff_id", uuid),
        ("department", sa.String(128)),
        ("verification_status", sa.String(32)),
        ("approval_status", sa.String(32)),
        ("visit_status", sa.String(32)),
        ("expected_checkout_at", sa.DateTime(timezone=True)),
        ("created_at", sa.DateTime(timezone=True)),
    ]:
        _add_column_if_missing("visitors", col, typ)

    for col, typ in [
        ("camera_type", sa.String(64)),
        ("building", sa.String(128)),
        ("floor", sa.String(32)),
        ("location_name", sa.String(255)),
        ("room_id", uuid),
        ("approval_status", sa.String(32)),
        ("is_active", sa.Boolean()),
        ("frame_rate", sa.Float()),
        ("consecutive_failures", sa.Integer()),
    ]:
        _add_column_if_missing("cameras", col, typ)

    _create_table_if_missing(
        "rooms",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("building", sa.String(128)),
        sa.Column("floor", sa.String(32)),
        sa.Column("capacity", sa.Integer(), default=30),
        sa.Column("status", sa.String(32), default="available"),
        sa.Column("zone_id", uuid, sa.ForeignKey("zones.id")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    if _has_table("rooms") and _has_column("cameras", "room_id"):
        bind = op.get_bind()
        fks = {fk["name"] for fk in inspect(bind).get_foreign_keys("cameras")}
        if "fk_cameras_room_id" not in fks:
            try:
                op.create_foreign_key("fk_cameras_room_id", "cameras", "rooms", ["room_id"], ["id"])
            except Exception:
                pass

    _create_table_if_missing(
        "room_cameras",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("room_id", uuid, sa.ForeignKey("rooms.id"), nullable=False),
        sa.Column("camera_id", uuid, sa.ForeignKey("cameras.id"), nullable=False),
        sa.Column("assignment_status", sa.String(32), default="pending"),
        sa.Column("approved_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    _create_table_if_missing(
        "meetings",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("purpose", sa.String(512)),
        sa.Column("host_staff_id", uuid, sa.ForeignKey("staff.id")),
        sa.Column("department", sa.String(128)),
        sa.Column("room_id", uuid, sa.ForeignKey("rooms.id")),
        sa.Column("date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("start_time", sa.String(8), nullable=False),
        sa.Column("end_time", sa.String(8), nullable=False),
        sa.Column("status", sa.String(32), default="scheduled"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    _create_table_if_missing(
        "meeting_participants",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("meeting_id", uuid, sa.ForeignKey("meetings.id"), nullable=False),
        sa.Column("person_type", sa.String(32), nullable=False),
        sa.Column("person_id", uuid, nullable=False),
    )

    _create_table_if_missing(
        "approval_requests",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("entity_type", sa.String(64), nullable=False),
        sa.Column("entity_id", uuid, nullable=False),
        sa.Column("status", sa.String(32), default="pending"),
        sa.Column("requested_by", uuid, sa.ForeignKey("user_roles.id")),
        sa.Column("reviewed_by", uuid, sa.ForeignKey("user_roles.id")),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("notes", sa.String()),
        sa.Column("metadata_json", sa.JSON()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    _create_table_if_missing(
        "notifications",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("user_id", uuid, sa.ForeignKey("user_roles.id")),
        sa.Column("type", sa.String(64), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("body", sa.String()),
        sa.Column("entity_type", sa.String(64)),
        sa.Column("entity_id", uuid),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    _create_table_if_missing(
        "library_visits",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("student_id", uuid, sa.ForeignKey("students.id"), nullable=False),
        sa.Column("entry_time", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("exit_time", sa.DateTime(timezone=True)),
        sa.Column("duration_minutes", sa.Integer()),
        sa.Column("camera_id_in", uuid, sa.ForeignKey("cameras.id")),
        sa.Column("camera_id_out", uuid, sa.ForeignKey("cameras.id")),
    )

    _create_table_if_missing(
        "consent_records",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("person_type", sa.String(32), nullable=False),
        sa.Column("person_id", uuid, nullable=False),
        sa.Column("consent_type", sa.String(64), nullable=False),
        sa.Column("granted_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("ip_address", sa.String(64)),
    )

    _create_table_if_missing(
        "retention_policies",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("resource_type", sa.String(64), unique=True, nullable=False),
        sa.Column("retention_days", sa.Integer(), default=365),
        sa.Column("action", sa.String(32), default="delete"),
        sa.Column("is_active", sa.Boolean(), default=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    _create_table_if_missing(
        "data_access_logs",
        sa.Column("id", uuid, primary_key=True),
        sa.Column("user_id", uuid, sa.ForeignKey("user_roles.id")),
        sa.Column("resource_type", sa.String(64), nullable=False),
        sa.Column("resource_id", uuid),
        sa.Column("action", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    for table in [
        "data_access_logs",
        "retention_policies",
        "consent_records",
        "library_visits",
        "notifications",
        "approval_requests",
        "meeting_participants",
        "meetings",
        "room_cameras",
        "rooms",
        "student_face_embeddings",
    ]:
        if _has_table(table):
            op.drop_table(table)
    if _has_table("cameras"):
        for col in [
            "camera_type", "building", "floor", "location_name", "room_id",
            "approval_status", "is_active", "frame_rate", "consecutive_failures",
        ]:
            if _has_column("cameras", col):
                op.drop_column("cameras", col)
    if _has_table("visitors"):
        for col in [
            "mobile", "email", "gov_id_type", "gov_id_number", "photo_url", "host_staff_id",
            "department", "verification_status", "approval_status", "visit_status",
            "expected_checkout_at", "created_at",
        ]:
            if _has_column("visitors", col):
                op.drop_column("visitors", col)
    if _has_table("attendance_events"):
        for col in [
            "method", "verification_status", "time_in", "time_out",
            "duration_minutes", "building", "location_name",
        ]:
            if _has_column("attendance_events", col):
                op.drop_column("attendance_events", col)
    if _has_table("students"):
        for col in [
            "enrollment_number", "class_name", "branch", "course",
            "semester", "section", "building", "photo_url",
        ]:
            if _has_column("students", col):
                op.drop_column("students", col)
