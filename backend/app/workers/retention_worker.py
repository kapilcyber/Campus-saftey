"""Data retention background worker."""

from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import inspect

from app.core.database import SessionLocal
from app.models import Alert, AttendanceEvent, AuditLog, Incident, RetentionPolicy, Visitor


def _has_column(db, model, column: str) -> bool:
    table = model.__tablename__
    cols = {c["name"] for c in inspect(db.get_bind()).get_columns(table)}
    return column in cols


def run_retention_once() -> dict[str, int]:
    db = SessionLocal()
    counts: dict[str, int] = {}
    try:
        policies = db.query(RetentionPolicy).filter(RetentionPolicy.is_active.is_(True)).all()
        now = datetime.now(timezone.utc)
        for policy in policies:
            cutoff = now - timedelta(days=policy.retention_days)
            if policy.resource_type == "attendance":
                n = db.query(AttendanceEvent).filter(AttendanceEvent.event_at < cutoff).delete()
            elif policy.resource_type == "visitors":
                if _has_column(db, Visitor, "created_at"):
                    n = db.query(Visitor).filter(Visitor.created_at < cutoff).delete()
                else:
                    n = db.query(Visitor).filter(Visitor.checkin_at < cutoff).delete()
            elif policy.resource_type == "alerts":
                n = db.query(Alert).filter(Alert.created_at < cutoff, Alert.status != "open").delete()
            elif policy.resource_type == "incidents":
                n = db.query(Incident).filter(Incident.created_at < cutoff, Incident.status == "resolved").delete()
            else:
                n = 0
            counts[policy.resource_type] = n
            if n:
                db.add(
                    AuditLog(
                        action="retention_purge",
                        resource_type=policy.resource_type,
                        details={"deleted": n, "cutoff": cutoff.isoformat()},
                    )
                )
        db.commit()
    finally:
        db.close()
    return counts


def run_forever(interval_hours: int = 24) -> None:
    while True:
        run_retention_once()
        time.sleep(interval_hours * 3600)


if __name__ == "__main__":
    run_forever()
