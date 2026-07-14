import os
import uuid
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from datetime import datetime

from app.database import get_db
from app.routers.auth import get_current_user
from app import models, schemas, utils
from app.services.storage_service import StorageService

router = APIRouter(prefix="/api/resumes", tags=["Resumes"])
singular_router = APIRouter(prefix="/api/resume", tags=["Resumes"])

def extract_text_from_file(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    text = ""
    
    if ext == ".pdf":
        # 1. Try PyMuPDF (fitz) first
        try:
            import fitz
            doc = fitz.open(file_path)
            for page in doc:
                page_text = page.get_text()
                if page_text:
                    text += page_text + "\n"
        except Exception as e:
            print(f"PyMuPDF fitz extraction failed: {e}")
            
        # 2. Try pdfplumber as fallback
        if not text.strip():
            try:
                import pdfplumber
                with pdfplumber.open(file_path) as pdf:
                    for page in pdf.pages:
                        page_text = page.extract_text()
                        if page_text:
                            text += page_text + "\n"
            except Exception as e:
                print(f"pdfplumber extraction failed: {e}")
    elif ext in [".docx", ".doc"]:
        try:
            import docx
            doc = docx.Document(file_path)
            for para in doc.paragraphs:
                text += para.text + "\n"
        except Exception as e:
            print(f"docx extraction failed: {e}")

    return text.strip()

@router.post("/upload", response_model=schemas.ResumeResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Validate File
    StorageService.validate_file(file)
    
    file_ext = os.path.splitext(file.filename)[1]
    unique_filename = f"user_{current_user.id}_{uuid.uuid4().hex}{file_ext}"
    
    # Save File
    file_path = await StorageService.save_resume(file, unique_filename)
    file_size = os.path.getsize(file_path)
    
    # Extract Text
    parsed_text = extract_text_from_file(file_path)
    if not parsed_text:
        parsed_text = "Empty Resume / Scanned Image document"
    
    # Parse with AI
    from app.services.ai_service import AIService
    ai_data = AIService.parse_resume(parsed_text)
    
    # Create DB Record
    public_id = utils.generate_sequential_id(db, models.Resume, "RES")
    db_resume = models.Resume(
        public_id=public_id,
        user_id=current_user.id,
        filename=file.filename,
        file_name=file.filename,
        file_path=file_path,
        file_size=file_size,
        parsed_text=parsed_text,
        experience=ai_data.get("experience"),
        education=ai_data.get("education"),
        certifications=ai_data.get("certifications"),
        languages=ai_data.get("languages"),
        summary=ai_data.get("summary")
    )
    db.add(db_resume)
    db.commit()
    db.refresh(db_resume)
    
    # Create relational tables
    if "analysis" in ai_data:
        a = ai_data["analysis"]
        analysis_record = models.ResumeAnalysis(
            resume_id=db_resume.id,
            experience_level=a.get("experience_level"),
            strengths=a.get("strengths") if isinstance(a.get("strengths"), str) else ", ".join(a.get("strengths", [])),
            weaknesses=a.get("weaknesses") if isinstance(a.get("weaknesses"), str) else ", ".join(a.get("weaknesses", [])),
            missing_skills=a.get("missing_skills") if isinstance(a.get("missing_skills"), str) else ", ".join(a.get("missing_skills", [])),
            project_quality=a.get("project_quality"),
            resume_quality=a.get("resume_quality"),
            grammar=a.get("grammar")
        )
        db.add(analysis_record)
        
    for skill in ai_data.get("structured_skills", []):
        db.add(models.ResumeSkill(resume_id=db_resume.id, name=skill.get("name"), category=skill.get("category")))
        
    for proj in ai_data.get("structured_projects", []):
        db.add(models.ResumeProject(
            resume_id=db_resume.id,
            title=proj.get("title"),
            description=proj.get("description"),
            technologies=proj.get("technologies") if isinstance(proj.get("technologies"), str) else ", ".join(proj.get("technologies", [])),
            score=proj.get("score")
        ))
        
    for role in ai_data.get("recommended_roles", []):
        db.add(models.ResumeRole(
            resume_id=db_resume.id,
            role_name=role.get("role_name"),
            match_percentage=role.get("match_percentage"),
            reason=role.get("reason"),
            required_missing_skills=role.get("required_missing_skills") if isinstance(role.get("required_missing_skills"), str) else ", ".join(role.get("required_missing_skills", [])),
            suggested_learning_path=role.get("suggested_learning_path")
        ))
        
    if "scores" in ai_data:
        s = ai_data["scores"]
        db.add(models.ResumeScore(
            resume_id=db_resume.id,
            overall_score=s.get("overall_score"),
            ats_score=s.get("ats_score"),
            skill_match_score=s.get("skill_match_score"),
            communication_score=s.get("communication_score"),
            technical_score=s.get("technical_score")
        ))
        
    db.commit()
    db.refresh(db_resume)
    
    audit = models.AuditLog(
        user_id=current_user.id,
        action="upload_resume",
        details=f"Uploaded resume. Public ID: {db_resume.public_id}"
    )
    db.add(audit)
    db.commit()
    
    # Inject Custom Hackathon Response fields for validation
    db_resume.success = True
    db_resume.resumeId = db_resume.public_id
    db_resume.fileName = db_resume.filename
    db_resume.path = db_resume.file_path
    db_resume.message = "Resume uploaded successfully"
    db_resume.user_id = current_user.public_id
    
    return db_resume

@router.get("/my-resume", response_model=List[schemas.ResumeResponse])
def get_user_resumes(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resumes = db.query(models.Resume).filter(models.Resume.user_id == current_user.id).order_by(models.Resume.created_at.desc()).all()
    for r in resumes:
        r.success = True
        r.resumeId = r.public_id
        r.fileName = r.filename
        r.path = r.file_path
        r.message = "Resume retrieved successfully"
        r.user_id = current_user.public_id
    return resumes

@singular_router.post("/upload", response_model=schemas.ResumeResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume_singular(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return await upload_resume(file=file, current_user=current_user, db=db)
