"""Add missing columns/tables on existing SQLite (and other) databases.

SQLAlchemy ``create_all`` creates new tables but does not alter existing ones.
This module bridges that gap for dev SQLite databases upgraded in-place.
"""

from __future__ import annotations

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.types import Boolean, DateTime, Float, Integer, LargeBinary, String, Text

from app.core.database import Base, engine
import app.models  # noqa: F401 — register all models


def _sql_type(col) -> str:
    t = col.type
    if isinstance(t, String):
        length = getattr(t, "length", None)
        return f"VARCHAR({length})" if length else "TEXT"
    if isinstance(t, Text):
        return "TEXT"
    if isinstance(t, Integer):
        return "INTEGER"
    if isinstance(t, Boolean):
        return "BOOLEAN"
    if isinstance(t, Float):
        return "FLOAT"
    if isinstance(t, LargeBinary):
        return "BLOB"
    if isinstance(t, DateTime):
        return "DATETIME"
    # UUID and JSON stored as string/blob on SQLite
    return "TEXT"


def sync_schema(eng: Engine | None = None) -> None:
    eng = eng or engine
    if not str(eng.url).startswith("sqlite"):
        # For PostgreSQL rely on Alembic; optional no-op here
        return

    insp = inspect(eng)
    existing_tables = set(insp.get_table_names())

    with eng.begin() as conn:
        for table_name, table in Base.metadata.tables.items():
            if table_name not in existing_tables:
                continue
            existing_cols = {c["name"] for c in insp.get_columns(table_name)}
            for col in table.columns:
                if col.name in existing_cols:
                    continue
                sql_type = _sql_type(col)
                conn.execute(text(f'ALTER TABLE "{table_name}" ADD COLUMN "{col.name}" {sql_type}'))
                existing_cols.add(col.name)

        # Sensible defaults for legacy camera rows after column adds
        if "cameras" in existing_tables:
            conn.execute(
                text(
                    "UPDATE cameras SET camera_type = 'indoor' "
                    "WHERE camera_type IS NULL"
                )
            )
            conn.execute(
                text(
                    "UPDATE cameras SET approval_status = 'approved' "
                    "WHERE approval_status IS NULL"
                )
            )
            conn.execute(
                text(
                    "UPDATE cameras SET is_active = 1 "
                    "WHERE is_active IS NULL"
                )
            )
            conn.execute(
                text(
                    "UPDATE cameras SET consecutive_failures = 0 "
                    "WHERE consecutive_failures IS NULL"
                )
            )

        if "visitors" in existing_tables:
            conn.execute(
                text(
                    "UPDATE visitors SET created_at = checkin_at "
                    "WHERE created_at IS NULL AND checkin_at IS NOT NULL"
                )
            )
