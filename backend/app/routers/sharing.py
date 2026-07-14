from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
from jose import jwt, JWTError

from app.database import get_db
from app.routers.auth import get_current_user
from app import models, schemas, utils

router = APIRouter(prefix="/api/sharing", tags=["Secure Sharing Link Builder"])

class ShareRequest(BaseModel):
    resource_type: str # profile, resume, report, certificate
    resource_id: str   # public prefix ID, e.g. SH-CAN-2026-000001
    expires_in_seconds: int = 3600 * 24 # default 1 day
    password: Optional[str] = None

class ShareResponse(BaseModel):
    secure_link: str
    invite_token: str
    password_protected: bool
    expiry: datetime

@router.post("/generate", response_model=ShareResponse)
def generate_sharing_link(
    data: ShareRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    expiry = datetime.utcnow() + timedelta(seconds=data.expires_in_seconds)
    
    # Store token constraints
    payload = {
        "resource_type": data.resource_type,
        "resource_id": data.resource_id,
        "password_protected": bool(data.password),
        "password_hash": utils.get_password_hash(data.password) if data.password else None,
        "exp": int(expiry.timestamp())
    }
    
    token = jwt.encode(payload, utils.SECRET_KEY, algorithm=utils.ALGORITHM)
    secure_url = f"/api/sharing/verify/{token}"
    
    # Audit log
    audit = models.AuditLog(
        user_id=current_user.id,
        action="generate_share_link",
        details=f"Shared {data.resource_type} public ID: {data.resource_id}. Password Protected: {bool(data.password)}"
    )
    db.add(audit)
    db.commit()

    return {
        "secure_link": secure_url,
        "invite_token": token,
        "password_protected": bool(data.password),
        "expiry": expiry
    }

@router.get("/verify/{token}")
def verify_sharing_link(
    token: str,
    password: Optional[str] = None,
    db: Session = Depends(get_db)
):
    try:
        payload = jwt.decode(token, utils.SECRET_KEY, algorithms=[utils.ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=400, detail="Secure link expired or invalid signature")
        
    res_type = payload.get("resource_type")
    res_id = payload.get("resource_id")
    pw_protected = payload.get("password_protected")
    pw_hash = payload.get("password_hash")
    
    if pw_protected:
        if not password:
            raise HTTPException(status_code=401, detail="Password required to access this resource")
        if not utils.verify_password(password, pw_hash):
            raise HTTPException(status_code=403, detail="Password incorrect")
            
    # Resolve actual resource from DB and return it securely
    if res_type == "profile":
        user = db.query(models.User).filter(models.User.public_id == res_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="Profile not found")
        return {
            "resource_type": "profile",
            "data": {
                "public_id": user.public_id,
                "name": user.full_name,
                "email": user.email,
                "role": user.role,
                "username": user.username,
                "display_name": user.display_name,
                "created_at": user.created_at
            }
        }
        
    elif res_type == "resume":
        resume = db.query(models.Resume).filter(models.Resume.public_id == res_id).first()
        if not resume:
            raise HTTPException(status_code=404, detail="Resume not found")
        return {
            "resource_type": "resume",
            "data": {
                "public_id": resume.public_id,
                "filename": resume.filename,
                "skills": resume.skills,
                "experience": resume.experience,
                "education": resume.education,
                "projects": resume.projects,
                "summary": resume.summary,
                "job_role": resume.job_role
            }
        }
        
    elif res_type == "report":
        report = db.query(models.Feedback).filter(models.Feedback.public_id == res_id).first()
        if not report:
            raise HTTPException(status_code=404, detail="Assessment Report not found")
        return {
            "resource_type": "report",
            "data": {
                "public_id": report.public_id,
                "communication_grade": report.communication_grade,
                "confidence_grade": report.confidence_grade,
                "technical_grade": report.technical_grade,
                "professionalism_grade": report.professionalism_grade,
                "overall_grade": report.overall_grade,
                "strengths": report.strengths,
                "weaknesses": report.weaknesses,
                "suggestions": report.suggestions,
                "learning_resources": report.learning_resources
            }
        }
        
    raise HTTPException(status_code=400, detail="Invalid resource type")
