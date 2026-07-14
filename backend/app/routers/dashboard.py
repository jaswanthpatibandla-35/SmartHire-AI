from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.database import get_db
from app.routers.auth import get_current_user, require_role
from app import models, schemas

router = APIRouter(prefix="/api", tags=["Dashboards"])

@router.get("/candidate/dashboard")
def get_candidate_dashboard(
    current_user: models.User = Depends(require_role(["candidate"])),
    db: Session = Depends(get_db)
):
    resumes = db.query(models.Resume).filter(models.Resume.user_id == current_user.id).order_by(models.Resume.created_at.desc()).all()
    sessions = db.query(models.InterviewSession).filter(models.InterviewSession.user_id == current_user.id).order_by(models.InterviewSession.created_at.desc()).all()

    completed = [s for s in sessions if s.status == "completed"]
    total = len(sessions)

    scores = [s.feedback.overall_grade for s in completed if s.feedback]
    avg_score = round(sum(scores) / len(scores)) if scores else 0
    best_score = round(max(scores)) if scores else 0

    # Score improvement: compare last 3 vs first 3 completed
    score_improvement = 0
    if len(scores) >= 2:
        first_half = scores[max(0, len(scores)-3):]
        second_half = scores[:min(3, len(scores))]
        score_improvement = round(sum(first_half)/len(first_half) - sum(second_half)/len(second_half)) if second_half else 0

    # Score trend (last 10 sessions with scores)
    score_trend = [round(s.feedback.overall_grade) for s in reversed(completed) if s.feedback][-10:]

    latest_resume = resumes[0] if resumes else None
    skills_count = len(latest_resume.skills.split(',')) if latest_resume and latest_resume.skills else 0
    confidence = round(sum(s.feedback.confidence_grade for s in completed if s.feedback) / len(completed)) if completed else 0
    completion_rate = round((len(completed) / total) * 100) if total > 0 else 100

    recent_sessions_data = []
    for s in sessions[:5]:
        recent_sessions_data.append({
            "id": s.id,
            "public_id": s.public_id,
            "job_title": s.job_title,
            "difficulty": s.difficulty,
            "status": s.status,
            "created_at": s.created_at,
            "overall_grade": s.feedback.overall_grade if s.feedback else None,
            "communication_grade": s.feedback.communication_grade if s.feedback else None,
            "confidence_grade": s.feedback.confidence_grade if s.feedback else None,
            "technical_grade": s.feedback.technical_grade if s.feedback else None,
        })

    return {
        "user": {
            "id": current_user.id,
            "public_id": current_user.public_id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "role": current_user.role,
            "username": current_user.username,
            "display_name": current_user.display_name,
        },
        "stats": {
            "totalInterviews": total,
            "completedInterviews": len(completed),
            "avgScore": avg_score,
            "bestScore": best_score,
            "scoreImprovement": score_improvement,
            "skillsCount": skills_count,
            "confidence": confidence,
            "completionRate": completion_rate,
            "scoreTrend": score_trend,
        },
        "resumes": resumes,
        "recentSessions": recent_sessions_data,
    }

@router.get("/candidate/history")
def get_candidate_history(
    current_user: models.User = Depends(require_role(["candidate"])),
    db: Session = Depends(get_db)
):
    sessions = db.query(models.InterviewSession).filter(models.InterviewSession.user_id == current_user.id).order_by(models.InterviewSession.created_at.desc()).all()
    return sessions

@router.get("/candidate/report")
def get_candidate_reports(
    current_user: models.User = Depends(require_role(["candidate"])),
    db: Session = Depends(get_db)
):
    feedbacks = db.query(models.Feedback).join(models.InterviewSession).filter(models.InterviewSession.user_id == current_user.id).order_by(models.Feedback.created_at.desc()).all()
    return feedbacks

@router.get("/recruiter/dashboard")
def get_recruiter_dashboard(
    current_user: models.User = Depends(require_role(["recruiter", "admin"])),
    db: Session = Depends(get_db)
):
    # Fetch all candidate sessions
    sessions = db.query(models.InterviewSession).order_by(models.InterviewSession.created_at.desc()).all()
    candidates_count = db.query(models.User).filter(models.User.role == "candidate").count()
    
    # Calculate stats
    completed = [s for s in sessions if s.status == "completed"]
    pending = [s for s in sessions if s.status == "pending"]
    in_progress = [s for s in sessions if s.status == "in_progress"]
    
    avg_score = 0
    if len(completed) > 0:
        avg_score = round(sum(s.feedback.overall_grade for s in completed if s.feedback) / len(completed))
        
    # Top candidates (score > 85)
    top_candidates = []
    for s in completed:
        if s.feedback and s.feedback.overall_grade >= 80:
            top_candidates.append({
                "session_id": s.public_id,
                "candidate_name": s.user.full_name,
                "candidate_email": s.user.email,
                "job_title": s.job_title,
                "score": s.feedback.overall_grade
            })
            
    return {
        "stats": {
            "totalCandidates": candidates_count,
            "completedInterviews": len(completed),
            "pendingInterviews": len(pending) + len(in_progress),
            "avgScore": avg_score
        },
        "topCandidates": top_candidates[:5],
        "recentSessions": [{
            "id": s.public_id,
            "candidate_name": s.user.full_name,
            "candidate_email": s.user.email,
            "job_title": s.job_title,
            "difficulty": s.difficulty,
            "status": s.status,
            "created_at": s.created_at,
            "overall_grade": s.feedback.overall_grade if s.feedback else None
        } for s in sessions[:10]]
    }

@router.get("/recruiter/candidates")
def get_recruiter_candidates_list(
    current_user: models.User = Depends(require_role(["recruiter", "admin"])),
    db: Session = Depends(get_db)
):
    # Fetch all candidates with sessions/resumes
    candidates = db.query(models.User).filter(models.User.role == "candidate").all()
    results = []
    
    for cand in candidates:
        latest_session = db.query(models.InterviewSession).filter(models.InterviewSession.user_id == cand.id).order_by(models.InterviewSession.created_at.desc()).first()
        latest_resume = db.query(models.Resume).filter(models.Resume.user_id == cand.id).order_by(models.Resume.created_at.desc()).first()
        
        results.append({
            "id": cand.public_id,
            "name": cand.full_name,
            "email": cand.email,
            "skills": latest_resume.skills if latest_resume else "None uploaded",
            "experience": latest_resume.experience if latest_resume else "None specified",
            "latest_score": latest_session.feedback.overall_grade if latest_session and latest_session.feedback else None,
            "status": latest_session.status if latest_session else "No assessments started",
            "last_active": cand.created_at
        })
        
    return results

@router.get("/recruiter/reports")
def get_recruiter_funnel_analytics(
    current_user: models.User = Depends(require_role(["recruiter", "admin"])),
    db: Session = Depends(get_db)
):
    # Funnel and statistics charts data
    sessions = db.query(models.InterviewSession).all()
    total = len(sessions)
    completed = len([s for s in sessions if s.status == "completed"])
    in_progress = len([s for s in sessions if s.status == "in_progress"])
    pending = len([s for s in sessions if s.status == "pending"])
    
    # Hiring funnel mock distributions
    funnel = {
        "applications": total,
        "screened": round(total * 0.8),
        "interviewed": completed,
        "offered": round(completed * 0.25)
    }
    
    # Skills distribution stats for chart
    resumes = db.query(models.Resume).all()
    skills_map = {}
    for res in resumes:
        if res.skills:
            for s in res.skills.split(', '):
                skills_map[s] = skills_map.get(s, 0) + 1
                
    sorted_skills = sorted(skills_map.items(), key=lambda x: x[1], reverse=True)
    skills_chart = [{"label": item[0], "val": item[1]} for item in sorted_skills[:5]]

    return {
        "funnel": funnel,
        "skillsChart": skills_chart,
        "sessionStatus": {
            "completed": completed,
            "inProgress": in_progress,
            "pending": pending
        }
    }

@router.delete("/recruiter/sessions/{public_id}")
def delete_session(
    public_id: str,
    current_user: models.User = Depends(require_role(["recruiter", "admin"])),
    db: Session = Depends(get_db)
):
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == public_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    db.delete(session)
    db.commit()
    return {"message": "Session deleted successfully"}
