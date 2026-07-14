from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import Staff
from app.schemas import StaffCreate, StaffOut
from app.services.face_service import FaceService

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("", response_model=list[StaffOut])
def list_staff(db: Session = Depends(get_db), _user=Depends(require_roles("admin"))):
    return db.query(Staff).order_by(Staff.employee_id).all()


@router.post("", response_model=StaffOut)
def create_staff(
    body: StaffCreate,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    staff = Staff(**body.model_dump())
    db.add(staff)
    db.commit()
    db.refresh(staff)
    return staff


@router.post("/{staff_id}/enroll-face")
async def enroll_face(
    staff_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    data = await file.read()
    try:
        return FaceService(db).enroll_staff(staff_id, data)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
