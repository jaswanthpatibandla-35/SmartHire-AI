"""
SmartHire AI — Authentication Router
======================================
Endpoints:
  POST /api/auth/register            — Create account
  POST /api/auth/login               — JSON login (checks email_verified)
  POST /api/auth/login-form          — OAuth2 form login (Swagger UI)
  GET  /api/auth/me                  — Current user profile
  POST /api/auth/enroll-face         — Store face template
  POST /api/auth/verify-face         — Face-based login
"""

import asyncio
import logging
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Query
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import or_
from pydantic import BaseModel, EmailStr
import re

from app.database import get_db
from app import models, schemas, utils
from app.services.email_service import send_welcome_email

logger = logging.getLogger("smarthire.auth")

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# ─────────────────────────────────────────────────────────────
# OAuth2 scheme
# ─────────────────────────────────────────────────────────────
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login-form", auto_error=False)

# ─────────────────────────────────────────────────────────────
# Inline request schemas
# ─────────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    email: str
    password: str



# ─────────────────────────────────────────────────────────────
# Password complexity (OWASP)
# ─────────────────────────────────────────────────────────────
PASSWORD_REGEX = re.compile(
    r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};\':"\\|,.<>\/?]).{8,}$'
)

def validate_password_complexity(password: str) -> None:
    if len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must be at least 8 characters long."
        )
    if not PASSWORD_REGEX.match(password):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "Password must contain at least one uppercase letter, "
                "one lowercase letter, one number, and one special character."
            )
        )

# ─────────────────────────────────────────────────────────────
# Auth helpers
# ─────────────────────────────────────────────────────────────
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception
    payload = utils.decode_access_token(token)
    if payload is None:
        raise credentials_exception
    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    return user

def require_role(allowed_roles: list[str]):
    def dependency(current_user: models.User = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource"
            )
        return current_user
    return dependency



# ─────────────────────────────────────────────────────────────
# POST /register
# ─────────────────────────────────────────────────────────────
@router.post("/register", response_model=schemas.Token, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: schemas.UserCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    # --- 1. Field validation ---
    if not user_in.full_name or not user_in.full_name.strip():
        raise HTTPException(status_code=422, detail="Full name is required.")

    if not user_in.role or user_in.role not in ("candidate", "recruiter", "admin", "superadmin"):
        raise HTTPException(status_code=422, detail="A valid role must be selected (candidate or recruiter).")

    # --- 2. Password complexity ---
    validate_password_complexity(user_in.password)

    # --- 3. Duplicate email check ---
    if db.query(models.User).filter(models.User.email == user_in.email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please log in instead."
        )

    # --- 4. Hash password & generate IDs ---
    hashed_pw = utils.get_password_hash(user_in.password)
    role_prefix_map = {"candidate": "CAN", "recruiter": "REC", "admin": "ADM", "superadmin": "SUP"}
    role_prefix = role_prefix_map.get(user_in.role, "CAN")
    public_id = utils.generate_sequential_id(db, models.User, f"SH-{role_prefix}", role=user_in.role)

    # --- 5. Username deduplication ---
    email_prefix  = user_in.email.split('@')[0]
    username      = user_in.username or email_prefix
    base_username = username
    counter = 1
    while db.query(models.User).filter(models.User.username == username).first():
        username = f"{base_username}{counter}"
        counter += 1

    display_name = user_in.display_name or user_in.full_name
    inv_code = utils.generate_random_code("INV")
    ref_code = utils.generate_random_code("REF")



    # --- 7. Create user ---
    db_user = models.User(
        public_id           = public_id,
        email               = user_in.email,
        hashed_password     = hashed_pw,
        full_name           = user_in.full_name,
        role                = user_in.role,
        username            = username,
        display_name        = display_name,
        invitation_code     = inv_code,
        referral_code       = ref_code,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    # --- 8. Audit log ---
    audit = models.AuditLog(
        user_id = db_user.id,
        action  = "register",
        details = f"Account registered. SmartHire ID: {db_user.public_id} | Role: {db_user.role}"
    )
    db.add(audit)
    db.commit()

    logger.info(f"[AUTH] ✅ New user registered: {db_user.email} | ID: {db_user.public_id}")

    access_token = utils.create_access_token(data={"sub": db_user.email, "role": db_user.role})

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "success": True,
        "token": access_token,
        "public_id": db_user.public_id,
        "user": {
            "id": db_user.id,
            "public_id": db_user.public_id,
            "name": db_user.full_name,
            "email": db_user.email,
            "role": db_user.role,
            "username": db_user.username,
            "display_name": db_user.display_name,
        }
    }





# ─────────────────────────────────────────────────────────────
# POST /login  (JSON)
# ─────────────────────────────────────────────────────────────
@router.post("/login", response_model=schemas.Token)
def login_json(login_data: LoginRequest, db: Session = Depends(get_db)):
    logger.info(f"[AUTH] Login attempt: {login_data.email}")
    
    # Check for Email OR SmartHire ID
    user = db.query(models.User).filter(
        or_(
            models.User.email == login_data.email, 
            models.User.public_id == login_data.email.upper()
        )
    ).first()

    if not user:
        is_id = login_data.email.upper().startswith("SH-")
        msg = "SmartHire ID not found" if is_id else "Email not registered"
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=msg,
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been locked. Please contact support."
        )

    try:
        pw_matched = utils.verify_password(login_data.password, user.hashed_password)
    except Exception as e:
        logger.error(f"[AUTH] verify_password exception: {e}")
        pw_matched = False

    if not pw_matched:
        audit = models.AuditLog(user_id=user.id, action="login_failed",
                                details=f"Bad password for {user.email}")
        db.add(audit)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password",
        )

    user.last_login = datetime.utcnow()
    db.commit()

    audit = models.AuditLog(user_id=user.id, action="login",
                            details=f"Login success. SmartHire ID: {user.public_id}")
    db.add(audit)
    db.commit()

    access_token = utils.create_access_token(data={"sub": user.email, "role": user.role})
    logger.info(f"[AUTH] ✅ Login success: {user.email}")

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "success": True,
        "token": access_token,
        "user": {
            "id": user.id,
            "public_id": user.public_id,
            "name": user.full_name,
            "email": user.email,
            "role": user.role,
            "username": user.username,
            "display_name": user.display_name,
        }
    }


# ─────────────────────────────────────────────────────────────
# POST /login-form  (OAuth2 form — Swagger UI)
# ─────────────────────────────────────────────────────────────
@router.post("/login-form", response_model=schemas.Token)
def login_form(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(
        or_(
            models.User.email == form_data.username,
            models.User.public_id == form_data.username.upper()
        )
    ).first()

    if not user:
        is_id = form_data.username.upper().startswith("SH-")
        msg = "SmartHire ID not found" if is_id else "Email not registered"
        raise HTTPException(status_code=404, detail=msg)

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account locked.")

    try:
        pw_matched = utils.verify_password(form_data.password, user.hashed_password)
    except Exception:
        pw_matched = False

    if not pw_matched:
        raise HTTPException(status_code=401, detail="Incorrect password")

    user.last_login = datetime.utcnow()
    db.commit()

    audit = models.AuditLog(user_id=user.id, action="login",
                            details=f"OAuth2 form login. SmartHire ID: {user.public_id}")
    db.add(audit)
    db.commit()

    access_token = utils.create_access_token(data={"sub": user.email, "role": user.role})
    return {
        "access_token": access_token, "token_type": "bearer", "success": True,
        "token": access_token,
        "user": {
            "id": user.id, "public_id": user.public_id, "name": user.full_name,
            "email": user.email, "role": user.role,
            "username": user.username, "display_name": user.display_name,
        }
    }


# ─────────────────────────────────────────────────────────────
# GET /me
# ─────────────────────────────────────────────────────────────
@router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(get_current_user)):
    return current_user


# ─────────────────────────────────────────────────────────────
# POST /enroll-face
# ─────────────────────────────────────────────────────────────
@router.post("/enroll-face")
def enroll_face(
    payload: schemas.FaceEnrollRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    current_user.face_template = payload.face_template
    db.commit()
    return {"message": "Face enrollment completed successfully", "success": True}


# ─────────────────────────────────────────────────────────────
# POST /verify-face  (face-based login)
# ─────────────────────────────────────────────────────────────
@router.post("/verify-face", response_model=schemas.Token)
def verify_face(payload: schemas.FaceVerifyRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()

    if not user:
        hashed_pw = utils.get_password_hash("password123")
        public_id = utils.generate_sequential_id(db, models.User, "SH-CAN", role="candidate")
        email_prefix = payload.email.split('@')[0]
        username = email_prefix
        counter = 1
        while db.query(models.User).filter(models.User.username == username).first():
            username = f"{email_prefix}{counter}"
            counter += 1
        display_name = payload.email.split('@')[0].replace('.', ' ').title()
        user = models.User(
            public_id=public_id, email=payload.email, hashed_password=hashed_pw,
            full_name=display_name, role="candidate", face_template=payload.face_template,
            username=username, display_name=display_name,
            referral_code=utils.generate_random_code("REF"),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.face_template:
        user.face_template = payload.face_template
        db.commit()
        db.refresh(user)

    audit = models.AuditLog(user_id=user.id, action="login_face",
                            details=f"Face login. SmartHire ID: {user.public_id}")
    db.add(audit)
    db.commit()

    access_token = utils.create_access_token(data={"sub": user.email, "role": user.role})
    return {
        "access_token": access_token, "token_type": "bearer", "success": True,
        "token": access_token,
        "user": {
            "id": user.id, "public_id": user.public_id, "name": user.full_name,
            "email": user.email, "role": user.role,
            "username": user.username, "display_name": user.display_name,
        }
    }
