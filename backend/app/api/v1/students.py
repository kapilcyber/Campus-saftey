from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import AuditLog, Student
from app.schemas import StudentCreate, StudentOut
from app.services.face_service import FaceService
from app.services.file_storage_service import FileStorageService

router = APIRouter(prefix="/students", tags=["students"])


@router.get("", response_model=list[StudentOut])
def list_students(
    search: str | None = None,
    department: str | None = None,
    class_name: str | None = None,
    section: str | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin", "faculty")),
):
    q = db.query(Student).filter(Student.is_active.is_(True))
    if department:
        q = q.filter(Student.department == department)
    if class_name:
        q = q.filter(Student.class_name == class_name)
    if section:
        q = q.filter(Student.section == section)
    if search:
        q = q.filter(
            or_(
                Student.full_name.ilike(f"%{search}%"),
                Student.roll_number.ilike(f"%{search}%"),
                Student.enrollment_number.ilike(f"%{search}%"),
            )
        )
    return q.order_by(Student.roll_number).offset(skip).limit(limit).all()


@router.post("", response_model=StudentOut)
def create_student(
    body: StudentCreate,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    if db.query(Student).filter(Student.roll_number == body.roll_number).first():
        raise HTTPException(400, "Roll number exists")
    student = Student(**body.model_dump())
    db.add(student)
    db.add(AuditLog(user_id=user.id, action="create_student", resource_type="student", details=body.model_dump()))
    db.commit()
    db.refresh(student)
    return student


@router.post("/with-photo", response_model=StudentOut)
async def create_student_with_photo(
    roll_number: str = Form(...),
    full_name: str = Form(...),
    enrollment_number: str | None = Form(None),
    department: str | None = Form(None),
    class_name: str | None = Form(None),
    branch: str | None = Form(None),
    course: str | None = Form(None),
    semester: str | None = Form(None),
    section: str | None = Form(None),
    building: str | None = Form(None),
    email: str | None = Form(None),
    photo: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    if db.query(Student).filter(Student.roll_number == roll_number).first():
        raise HTTPException(400, "Roll number exists")
    body = StudentCreate(
        roll_number=roll_number,
        full_name=full_name,
        enrollment_number=enrollment_number,
        department=department,
        class_name=class_name,
        branch=branch,
        course=course,
        semester=semester,
        section=section,
        building=building,
        email=email,
    )
    student = Student(**body.model_dump())
    if photo:
        student.photo_url = FileStorageService().save_upload("students", photo)
    db.add(student)
    db.add(AuditLog(user_id=user.id, action="create_student", resource_type="student", details=body.model_dump()))
    db.commit()
    db.refresh(student)
    return student


@router.post("/{student_id}/enroll-face")
async def enroll_face(
    student_id: UUID,
    file: UploadFile = File(...),
    angle: str = Form("front"),
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    data = await file.read()
    try:
        result = FaceService(db).enroll_student(student_id, data, angle=angle)
        db.add(AuditLog(user_id=user.id, action="enroll_face", resource_type="student", resource_id=student_id, details={"angle": angle}))
        db.commit()
        return result
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@router.delete("/{student_id}")
def delete_student(
    student_id: UUID,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(404, "Not found")
    student.is_active = False
    db.commit()
    return {"deleted": True}
