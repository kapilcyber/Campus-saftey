"""Internal notification service."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.events.publisher import publish_event
from app.models import Notification, UserRole


class NotificationService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def notify(
        self,
        *,
        user_id: UUID | None,
        ntype: str,
        title: str,
        body: str,
        entity_type: str | None = None,
        entity_id: UUID | None = None,
        roles: list[str] | None = None,
    ) -> list[Notification]:
        users: list[UserRole] = []
        if user_id:
            user = self.db.query(UserRole).filter(UserRole.id == user_id).first()
            if user:
                users = [user]
        elif roles:
            users = self.db.query(UserRole).filter(UserRole.role.in_(roles), UserRole.is_active.is_(True)).all()

        created: list[Notification] = []
        for user in users:
            n = Notification(
                user_id=user.id,
                type=ntype,
                title=title,
                body=body,
                entity_type=entity_type,
                entity_id=entity_id,
            )
            self.db.add(n)
            created.append(n)
        self.db.flush()
        for n in created:
            publish_event(
                "notifications",
                {
                    "id": str(n.id),
                    "user_id": str(n.user_id),
                    "type": n.type,
                    "title": n.title,
                    "body": n.body,
                    "entity_type": n.entity_type,
                    "entity_id": str(n.entity_id) if n.entity_id else None,
                    "created_at": n.created_at.isoformat() if n.created_at else None,
                },
            )
        return created

    def mark_read(self, notification_id: UUID, user_id: UUID) -> Notification | None:
        from datetime import datetime, timezone

        n = (
            self.db.query(Notification)
            .filter(Notification.id == notification_id, Notification.user_id == user_id)
            .first()
        )
        if n and not n.read_at:
            n.read_at = datetime.now(timezone.utc)
            self.db.flush()
        return n

    def mark_all_read(self, user_id: UUID) -> int:
        from datetime import datetime, timezone

        now = datetime.now(timezone.utc)
        count = (
            self.db.query(Notification)
            .filter(Notification.user_id == user_id, Notification.read_at.is_(None))
            .update({"read_at": now})
        )
        return count
