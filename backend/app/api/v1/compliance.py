from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models import AuditLog, ConsentRecord, DataAccessLog, RetentionPolicy, Student, Visitor
from app.schemas import (
    ConsentCreate,
    ConsentOut,
    DataAccessLogOut,
    ErasureRequest,
    RetentionPolicyOut,
    RetentionPolicyUpdate,
)

router = APIRouter(prefix="/compliance", tags=["compliance"])


@router.get("/retention-policies", response_model=list[RetentionPolicyOut])
def list_retention_policies(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    return db.query(RetentionPolicy).all()


@router.put("/retention-policies/{resource_type}", response_model=RetentionPolicyOut)
def update_retention_policy(
    resource_type: str,
    body: RetentionPolicyUpdate,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    policy = db.query(RetentionPolicy).filter(RetentionPolicy.resource_type == resource_type).first()
    if not policy:
        policy = RetentionPolicy(resource_type=resource_type)
        db.add(policy)
    policy.retention_days = body.retention_days
    policy.action = body.action
    policy.is_active = body.is_active
    db.add(AuditLog(user_id=user.id, action="update_retention", resource_type="retention_policy", details={"resource_type": resource_type}))
    db.commit()
    db.refresh(policy)
    return policy


@router.get("/consent/{person_type}/{person_id}", response_model=list[ConsentOut])
def get_consent(
    person_type: str,
    person_id: UUID,
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    return (
        db.query(ConsentRecord)
        .filter(ConsentRecord.person_type == person_type, ConsentRecord.person_id == person_id)
        .all()
    )


@router.post("/consent", response_model=ConsentOut)
def record_consent(
    body: ConsentCreate,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    consent = ConsentRecord(**body.model_dump())
    db.add(consent)
    db.commit()
    db.refresh(consent)
    return consent


@router.post("/erasure-request")
def erasure_request(
    body: ErasureRequest,
    db: Session = Depends(get_db),
    user=Depends(require_roles("admin")),
):
    if body.person_type == "student":
        student = db.query(Student).filter(Student.id == body.person_id).first()
        if student:
            student.face_embedding = None
            student.photo_url = None
            student.is_active = False
    elif body.person_type == "visitor":
        visitor = db.query(Visitor).filter(Visitor.id == body.person_id).first()
        if visitor:
            visitor.face_embedding = None
            visitor.photo_url = None
    db.add(
        AuditLog(
            user_id=user.id,
            action="erasure_request",
            resource_type=body.person_type,
            resource_id=body.person_id,
        )
    )
    db.commit()
    return {"erased": True}


@router.get("/access-logs", response_model=list[DataAccessLogOut])
def access_logs(
    db: Session = Depends(get_db),
    _user=Depends(require_roles("admin")),
):
    return db.query(DataAccessLog).order_by(DataAccessLog.created_at.desc()).limit(200).all()
