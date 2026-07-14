from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.core.security import create_access_token, verify_password
from app.models import AuditLog, UserRole
from app.schemas import LoginRequest, Token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=Token)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(UserRole).filter(UserRole.username == body.username).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": user.username, "role": user.role})
    log = AuditLog(
        user_id=user.id,
        action="login",
        resource_type="user",
        resource_id=user.id,
        details={"username": user.username},
    )
    db.add(log)
    db.commit()
    return Token(access_token=token)


@router.get("/me")
def me(user: UserRole = Depends(get_current_user)):
    return {"id": str(user.id), "username": user.username, "role": user.role, "email": user.email}
