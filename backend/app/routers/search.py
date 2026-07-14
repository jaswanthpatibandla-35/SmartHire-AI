from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any

from app.database import get_db
from app.routers.auth import get_current_user
from app import models

router = APIRouter(prefix="/api/search", tags=["Global Search"])

@router.get("")
def global_search(
    q: str = "",
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Search by SmartHire ID, name, email, job title. Available to all authenticated users."""
    results = {"candidates": [], "recruiters": [], "companies": [], "sessions": []}
    if not q.strip() or len(q.strip()) < 2:
        return results

    term = f"%{q.strip()}%"

    users = db.query(models.User).filter(
        (models.User.public_id.ilike(term)) |
        (models.User.email.ilike(term)) |
        (models.User.full_name.ilike(term)) |
        (models.User.username.ilike(term))
    ).limit(20).all()

    for u in users:
        sessions_q = db.query(models.InterviewSession).filter(models.InterviewSession.user_id == u.id)
        total_sessions = sessions_q.count()
        completed_sessions = sessions_q.filter(models.InterviewSession.status == "completed").all()
        scores = [s.feedback.overall_grade for s in completed_sessions if s.feedback]
        avg_score = round(sum(scores) / len(scores)) if scores else 0
        best_score = round(max(scores)) if scores else 0

        latest_resume = db.query(models.Resume).filter(models.Resume.user_id == u.id).order_by(models.Resume.created_at.desc()).first()

        u_dict = {
            "public_id": u.public_id,
            "name": u.full_name,
            "email": u.email,
            "role": u.role,
            "username": u.username,
            "display_name": u.display_name or u.full_name,
            "total_interviews": total_sessions,
            "avg_score": avg_score,
            "best_score": best_score,
            "skills": latest_resume.skills if latest_resume else "",
            "job_role": latest_resume.job_role if latest_resume else "",
            "created_at": u.created_at,
        }
        if u.role == "candidate":
            results["candidates"].append(u_dict)
        else:
            results["recruiters"].append(u_dict)

    companies = db.query(models.Company).filter(
        (models.Company.public_id.ilike(term)) |
        (models.Company.name.ilike(term)) |
        (models.Company.code.ilike(term))
    ).limit(10).all()
    for c in companies:
        results["companies"].append({
            "public_id": c.public_id,
            "name": c.name,
            "code": c.code,
        })

    sessions = db.query(models.InterviewSession).filter(
        (models.InterviewSession.public_id.ilike(term)) |
        (models.InterviewSession.job_title.ilike(term))
    ).limit(10).all()
    for s in sessions:
        results["sessions"].append({
            "public_id": s.public_id,
            "candidate": s.user.full_name if s.user else "Unknown",
            "candidate_id": s.user.public_id if s.user else None,
            "job_title": s.job_title,
            "status": s.status,
            "created_at": s.created_at,
        })

    return results

@router.get("/profile/{public_id}")
def get_profile_by_id(
    public_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a user's public profile by their SmartHire ID."""
    user = db.query(models.User).filter(models.User.public_id == public_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Profile not found")

    sessions_all = db.query(models.InterviewSession).filter(models.InterviewSession.user_id == user.id).all()
    completed = [s for s in sessions_all if s.status == "completed"]
    scores = [s.feedback.overall_grade for s in completed if s.feedback]
    avg_score = round(sum(scores) / len(scores)) if scores else 0
    best_score = round(max(scores)) if scores else 0
    latest_resume = db.query(models.Resume).filter(models.Resume.user_id == user.id).order_by(models.Resume.created_at.desc()).first()

    return {
        "public_id": user.public_id,
        "name": user.full_name,
        "email": user.email if current_user.role in ("recruiter", "admin") else None,
        "role": user.role,
        "username": user.username,
        "total_interviews": len(sessions_all),
        "completed_interviews": len(completed),
        "avg_score": avg_score,
        "best_score": best_score,
        "skills": latest_resume.skills if latest_resume else "",
        "experience": latest_resume.experience if latest_resume else "",
        "job_role": latest_resume.job_role if latest_resume else "",
        "joined": user.created_at,
    }
