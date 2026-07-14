from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import AuditLog, DataAccessLog, Visitor
from app.schemas import VisitorOut
from app.services.approval_service import ApprovalService
from app.services.file_storage_service import FileStorageService
from app.services.notification_service import NotificationService
from app.utils.pii import mask_email, mask_gov_id, mask_mobile

router = APIRouter(prefix="/visitors", tags=["visitors"])


def _mask_visitor(v: Visitor, is_admin: bool) -> VisitorOut:
    out = VisitorOut.model_validate(v)
    if not is_admin:
        out.mobile = mask_mobile(out.mobile)
        out.gov_id_number = mask_gov_id(out.gov_id_number)
        out.email = mask_email(out.email)
    return out


@router.get("/active", response_model=list[VisitorOut])
def active_visitors(
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    visitors = (
        db.query(Visitor)
        .filter(
            Visitor.visit_status.in_(["checked_in", "approved"]),
            Visitor.status.in_(["active", "pending"]),
        )
        .order_by(Visitor.checkin_at.desc().nulls_last(), Visitor.created_at.desc())
        .all()
    )
    return [_mask_visitor(v, user.role == "admin") for v in visitors]


@router.get("", response_model=list[VisitorOut])
def list_visitors(
    status: str | None = None,
    search: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    q = db.query(Visitor).order_by(Visitor.created_at.desc())
    if status:
        q = q.filter(Visitor.visit_status == status)
    if search:
        q = q.filter(
            or_(Visitor.full_name.ilike(f"%{search}%"), Visitor.host_name.ilike(f"%{search}%"))
        )
    return [_mask_visitor(v, user.role == "admin") for v in q.offset(skip).limit(limit).all()]


@router.get("/{visitor_id}", response_model=VisitorOut)
def get_visitor(
    visitor_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    visitor = db.query(Visitor).filter(Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(404, "Not found")
    db.add(
        DataAccessLog(
            user_id=user.id,
            resource_type="visitor",
            resource_id=visitor_id,
            action="view",
        )
    )
    db.commit()
    return _mask_visitor(visitor, user.role == "admin")


@router.post("/register", response_model=VisitorOut)
async def register_visitor(
    full_name: str = Form(...),
    purpose: str | None = Form(None),
    host_name: str | None = Form(None),
    host_staff_id: str | None = Form(None),
    department: str | None = Form(None),
    mobile: str | None = Form(None),
    email: str | None = Form(None),
    gov_id_type: str | None = Form(None),
    gov_id_number: str | None = Form(None),
    badge_hours: int = Form(8),
    photo: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    visitor = Visitor(
        full_name=full_name,
        purpose=purpose,
        host_name=host_name,
        host_staff_id=UUID(host_staff_id) if host_staff_id else None,
        department=department,
        mobile=mobile,
        email=email,
        gov_id_type=gov_id_type,
        gov_id_number=gov_id_number,
        approval_status="pending",
        visit_status="waiting",
        verification_status="pending",
        status="pending",
        expected_checkout_at=datetime.now(timezone.utc) + timedelta(hours=badge_hours),
        badge_expires_at=datetime.now(timezone.utc) + timedelta(hours=badge_hours),
    )
    if photo:
        photo_data = await photo.read()
        visitor.photo_url = FileStorageService().save_upload("visitors", photo_data, photo.filename)
    db.add(visitor)
    db.flush()
    ApprovalService(db).create_request(
        entity_type="visitor",
        entity_id=visitor.id,
        requested_by=user.id,
        metadata={"full_name": full_name, "host_name": host_name},
    )
    NotificationService(db).notify(
        roles=["admin"],
        ntype="visitor_waiting",
        title="Visitor waiting for approval",
        body=f"{full_name} is waiting for approval.",
        entity_type="visitor",
        entity_id=visitor.id,
    )
    db.commit()
    db.refresh(visitor)
    return _mask_visitor(visitor, user.role == "admin")


@router.post("/checkin", response_model=VisitorOut)
async def checkin_legacy(
    full_name: str = Form(...),
    purpose: str | None = Form(None),
    host_name: str | None = Form(None),
    badge_hours: int = Form(8),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    return await register_visitor(
        full_name=full_name,
        purpose=purpose,
        host_name=host_name,
        badge_hours=badge_hours,
        photo=file,
        db=db,
        user=user,
    )


@router.post("/{visitor_id}/checkin", response_model=VisitorOut)
def checkin_approved(
    visitor_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    visitor = db.query(Visitor).filter(Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(404, "Not found")
    if visitor.approval_status != "approved":
        raise HTTPException(400, "Visitor not approved")
    visitor.visit_status = "checked_in"
    visitor.status = "active"
    visitor.checkin_at = datetime.now(timezone.utc)
    NotificationService(db).notify(
        roles=["admin", "security"],
        ntype="visitor_checked_in",
        title="Visitor checked in",
        body=f"{visitor.full_name} has checked in.",
        entity_type="visitor",
        entity_id=visitor.id,
    )
    db.commit()
    db.refresh(visitor)
    return _mask_visitor(visitor, user.role == "admin")


@router.post("/{visitor_id}/checkout")
def checkout(
    visitor_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin", "security")),
):
    visitor = db.query(Visitor).filter(Visitor.id == visitor_id).first()
    if not visitor:
        raise HTTPException(404, "Not found")
    visitor.status = "checked_out"
    visitor.visit_status = "checked_out"
    visitor.checkout_at = datetime.now(timezone.utc)
    NotificationService(db).notify(
        roles=["admin", "security"],
        ntype="visitor_checked_out",
        title="Visitor checked out",
        body=f"{visitor.full_name} has checked out.",
        entity_type="visitor",
        entity_id=visitor.id,
    )
    db.commit()
    return {"checked_out": True}
