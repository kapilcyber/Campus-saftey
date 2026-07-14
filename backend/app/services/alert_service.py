"""Alert deduplication, persistence, and WebSocket broadcast."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.events.publisher import publish
from app.models import Alert, Incident


class AlertService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self._dedupe: dict[str, datetime] = {}
        self._subscribers: list[asyncio.Queue] = []

    def handle_event(self, event: dict[str, Any]) -> Alert | None:
        alert_type = event.get("alert_type", "generic")
        dedupe_key = f"{alert_type}:{event.get('camera_id')}:{event.get('zone_id')}"
        now = datetime.now(timezone.utc)
        last = self._dedupe.get(dedupe_key)
        if last and (now - last).total_seconds() < 30:
            return None
        self._dedupe[dedupe_key] = now

        alert = Alert(
            alert_type=alert_type,
            severity=event.get("severity", "medium"),
            camera_id=UUID(event["camera_id"]) if event.get("camera_id") else None,
            zone_id=UUID(event["zone_id"]) if event.get("zone_id") else None,
            message=event.get("message", alert_type),
            metadata_json=event.get("metadata"),
            status="open",
        )
        self.db.add(alert)
        self.db.commit()
        self.db.refresh(alert)

        payload = {
            "alert_id": str(alert.id),
            "alert_type": alert.alert_type,
            "severity": alert.severity,
            "message": alert.message,
            "camera_id": str(alert.camera_id) if alert.camera_id else None,
            "zone_id": str(alert.zone_id) if alert.zone_id else None,
            "created_at": alert.created_at.isoformat(),
        }
        publish("events:alert", payload)
        return alert

    def list_alerts(self, status: str | None = None, limit: int = 100) -> list[Alert]:
        q = self.db.query(Alert).order_by(Alert.created_at.desc())
        if status:
            q = q.filter(Alert.status == status)
        return q.limit(limit).all()

    def acknowledge(self, alert_id: UUID, user_id: UUID) -> Alert | None:
        alert = self.db.query(Alert).filter(Alert.id == alert_id).first()
        if not alert:
            return None
        alert.status = "acknowledged"
        alert.acknowledged_at = datetime.now(timezone.utc)
        alert.acknowledged_by = user_id
        self.db.commit()
        self.db.refresh(alert)
        return alert

    def create_incident(self, data: dict[str, Any]) -> Incident:
        incident = Incident(
            alert_id=UUID(data["alert_id"]) if data.get("alert_id") else None,
            title=data["title"],
            description=data.get("description"),
            assigned_to=UUID(data["assigned_to"]) if data.get("assigned_to") else None,
            status="open",
        )
        self.db.add(incident)
        self.db.commit()
        self.db.refresh(incident)
        return incident

    def resolve_incident(self, incident_id: UUID, notes: str | None = None) -> Incident | None:
        incident = self.db.query(Incident).filter(Incident.id == incident_id).first()
        if not incident:
            return None
        incident.status = "resolved"
        incident.resolved_at = datetime.now(timezone.utc)
        incident.resolution_notes = notes
        self.db.commit()
        self.db.refresh(incident)
        return incident

    def list_incidents(self, status: str | None = None) -> list[Incident]:
        q = self.db.query(Incident).order_by(Incident.created_at.desc())
        if status:
            q = q.filter(Incident.status == status)
        return q.all()

    async def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self._subscribers.append(q)
        return q

    async def broadcast(self, payload: dict[str, Any]) -> None:
        for q in self._subscribers:
            await q.put(payload)
