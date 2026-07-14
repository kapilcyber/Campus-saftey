from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models import Notification
from app.schemas import NotificationOut
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    unread_only: bool = False,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security", "faculty")),
):
    q = db.query(Notification).filter(Notification.user_id == user.id).order_by(Notification.created_at.desc())
    if unread_only:
        q = q.filter(Notification.read_at.is_(None))
    return q.limit(100).all()


@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security", "faculty")),
):
    n = NotificationService(db).mark_read(notification_id, user.id)
    db.commit()
    if n:
        db.refresh(n)
        return n
    return db.query(Notification).filter(Notification.id == notification_id).first()


@router.put("/read-all")
def mark_all_read(
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security", "faculty")),
):
    count = NotificationService(db).mark_all_read(user.id)
    db.commit()
    return {"marked_read": count}
