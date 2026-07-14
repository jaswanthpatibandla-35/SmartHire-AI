from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from app.database import get_db
from app.routers.auth import get_current_user
from app import models, schemas, utils

router = APIRouter(prefix="/api/interviews", tags=["Interviews"])

# Default Question Database for seeding fallback
DEFAULT_QUESTIONS = {
    "software engineer": [
        {"text": "Explain the difference between a process and a thread.", "type": "technical", "order": 1},
        {"text": "Tell me about a time you faced a difficult conflict in a team and how you resolved it.", "type": "behavioral", "order": 2},
        {"text": "Why do you want to join our company and what makes you a good fit?", "type": "hr", "order": 3},
        {"text": "How would you design a scalable URL shortener system?", "type": "technical", "order": 4}
    ],
    "frontend developer": [
        {"text": "What is the Virtual DOM in React and how does reconciliation work?", "type": "technical", "order": 1},
        {"text": "Describe a project where you had to optimize client-side performance.", "type": "behavioral", "order": 2},
        {"text": "How do you handle cross-browser compatibility issues in modern CSS?", "type": "technical", "order": 3},
        {"text": "Why are you interested in specializing in frontend technologies?", "type": "hr", "order": 4}
    ],
    "data scientist": [
        {"text": "What is overfitting in machine learning and how do you prevent it?", "type": "technical", "order": 1},
        {"text": "Explain the difference between supervised and unsupervised learning.", "type": "technical", "order": 2},
        {"text": "Describe a time you had to explain complex technical data results to non-technical stakeholders.", "type": "behavioral", "order": 3},
        {"text": "What are your career aspirations in the next 3-5 years?", "type": "hr", "order": 4}
    ]
}

@router.get("/invite/{code}", response_model=schemas.InterviewResponse)
def get_interview_by_invite(code: str, db: Session = Depends(get_db)):
    interview = db.query(models.Interview).filter(models.Interview.invite_code == code).first()
    if not interview:
        raise HTTPException(status_code=404, detail="Invalid invitation code")
    return interview

@router.post("/sessions", response_model=schemas.InterviewSessionResponse, status_code=status.HTTP_201_CREATED)
def create_session(
    session_in: schemas.InterviewSessionCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Determine optional campaign link
    interview_link = None
    company_id = None
    if session_in.interview_id:
        interview_link = db.query(models.Interview).filter(models.Interview.public_id == session_in.interview_id).first()
        if interview_link:
            company_id = interview_link.company_id

    # 1. Create session record with UUID and sequential public SES ID
    public_id = utils.generate_sequential_id(db, models.InterviewSession, "SES")
    db_session = models.InterviewSession(
        public_id=public_id,
        user_id=current_user.id,
        interview_id=interview_link.id if interview_link else None,
        company_id=company_id,
        job_title=session_in.job_title,
        job_description=session_in.job_description,
        difficulty=session_in.difficulty,
        status="pending"
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    
    # Fetch candidate's latest resume
    resume = db.query(models.Resume).filter(models.Resume.user_id == current_user.id).order_by(models.Resume.created_at.desc()).first()
    skills_str = resume.skills if resume else ""
    
    # 2. Generate customized questions with AI
    from app.services.ai_service import AIService
    questions_to_add = AIService.generate_questions(
        job_title=session_in.job_title,
        job_description=session_in.job_description or "",
        skills=skills_str or "general skills",
        difficulty=session_in.difficulty
    )
    
    import uuid as _uuid
    for q in questions_to_add:
        # Use UUID-based public_id to avoid sequential count collision in bulk insert
        year = datetime.utcnow().year
        short_hex = _uuid.uuid4().hex[:8].upper()
        que_public_id = f"QUE-{year}-{short_hex}"
        db_q = models.Question(
            public_id=que_public_id,
            session_id=db_session.id,
            question_text=q["text"],
            type=q["type"],
            order=q["order"]
        )
        db.add(db_q)
        
    db.commit()
    db.refresh(db_session)
    
    # Log Audit Action
    audit = models.AuditLog(
        user_id=current_user.id,
        action="create_session",
        details=f"Candidate generated interview session Public ID: {db_session.public_id}"
    )
    db.add(audit)
    db.commit()
    
    return db_session

@router.get("/sessions", response_model=List[schemas.InterviewSessionResponse])
def list_sessions(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Recruiters can see everything, Candidates can only see their own
    if current_user.role in ["recruiter", "admin", "superadmin"]:
        return db.query(models.InterviewSession).order_by(models.InterviewSession.created_at.desc()).all()
    return db.query(models.InterviewSession).filter(models.InterviewSession.user_id == current_user.id).order_by(models.InterviewSession.created_at.desc()).all()

@router.get("/sessions/{session_id}", response_model=schemas.InterviewSessionResponse)
def get_session(
    session_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Lookup by sequential public ID
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
        
    # Check ownership
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
        
    return session

@router.post("/sessions/{session_id}/responses", response_model=schemas.ResponseDetail)
def submit_response(
    session_id: str,
    response_in: schemas.ResponseCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Lookup session by public ID
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
        
    # Mark session status to in_progress
    if session.status == "pending":
        session.status = "in_progress"
        db.commit()
        
    # Fetch the corresponding question text using public ID lookup
    question = db.query(models.Question).filter(models.Question.public_id == response_in.question_id).first()
    question_text = question.question_text if question else "Explain your experiences."

    # Use dynamic AI service to evaluate the response
    from app.services.ai_service import AIService
    eval_result = AIService.evaluate_response(question_text, response_in.transcript or "")

    comm_score = eval_result["communication_score"]
    tech_score = eval_result["technical_score"]
    conf_score = eval_result["confidence_score"]
    prof_score = eval_result["professionalism_score"]
    overall_score = (comm_score * 0.30) + (conf_score * 0.25) + (tech_score * 0.30) + (prof_score * 0.15)
    
    db_response = models.Response(
        session_id=session.id,
        question_id=question.id if question else response_in.question_id,
        transcript=response_in.transcript,
        communication_score=comm_score,
        confidence_score=conf_score,
        technical_score=tech_score,
        professionalism_score=prof_score,
        overall_score=overall_score,
        feedback_text=eval_result["feedback_text"],
        duration_seconds=response_in.duration_seconds or 45
    )
    
    db.add(db_response)
    db.commit()
    db.refresh(db_response)
    
    # Check if all session questions have responses, if so auto-complete session
    total_q = db.query(models.Question).filter(models.Question.session_id == session.id).count()
    total_resp = db.query(models.Response).filter(models.Response.session_id == session.id).count()
    
    if total_resp >= total_q:
        session.status = "completed"
        # Compile overall feedback grades
        responses = db.query(models.Response).filter(models.Response.session_id == session.id).all()
        avg_comm = sum(r.communication_score for r in responses) / len(responses)
        avg_conf = sum(r.confidence_score for r in responses) / len(responses)
        avg_tech = sum(r.technical_score for r in responses) / len(responses)
        avg_prof = sum(r.professionalism_score for r in responses) / len(responses)
        avg_overall = (avg_comm * 0.30) + (avg_conf * 0.25) + (avg_tech * 0.30) + (avg_prof * 0.15)
        
        # Compile transcripts and questions for AI session feedback
        questions = db.query(models.Question).filter(models.Question.session_id == session.id).all()
        q_map = {q.id: q.question_text for q in questions}
        
        qa_list = []
        for r in responses:
            qa_list.append({
                "question": q_map.get(r.question_id, "Question"),
                "answer": r.transcript or ""
            })
            
        feedback_data = AIService.generate_session_feedback(session.job_title, qa_list)
        
        rep_public_id = utils.generate_sequential_id(db, models.Feedback, "REP")
        db_feedback = models.Feedback(
            public_id=rep_public_id,
            session_id=session.id,
            communication_grade=round(avg_comm, 1),
            confidence_grade=round(avg_conf, 1),
            technical_grade=round(avg_tech, 1),
            professionalism_grade=round(avg_prof, 1),
            overall_grade=round(avg_overall, 1),
            strengths=feedback_data["strengths"],
            weaknesses=feedback_data["weaknesses"],
            suggestions=feedback_data["suggestions"],
            learning_resources=feedback_data["learning_resources"]
        )
        db.add(db_feedback)
        
        # Log Audit Action for assessment completion
        audit = models.AuditLog(
            user_id=current_user.id,
            action="complete_session",
            details=f"Candidate completed session SES ID: {session.public_id}, Scorecard: {rep_public_id}"
        )
        db.add(audit)
        
        # Trigger notification
        notif_public_id = utils.generate_sequential_id(db, models.Notification, "NOT")
        db_notif = models.Notification(
            public_id=notif_public_id,
            user_id=current_user.id,
            title="Interview Completed",
            message=f"Assessment scorecard {rep_public_id} has been generated successfully."
        )
        db.add(db_notif)
        
    db.commit()
    
    # Map raw question_id back to public_id for serialization compatibility
    db_response.question_id = question.public_id if question else response_in.question_id
    db_response.session_id = session.public_id
    
    return db_response


@router.get("/sessions/{session_id}/transcript")
def get_session_transcript(
    session_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    import json
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")

    entries = []
    if session.transcript_json:
        try:
            entries = json.loads(session.transcript_json)
        except Exception:
            pass
            
    return {"entries": entries}


@router.post("/sessions/{session_id}/chat")
def submit_chat_message(
    session_id: str,
    payload: schemas.ChatMessageCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    import json
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
        
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")

    # Parse existing transcript
    transcript = []
    if session.transcript_json:
        try:
            transcript = json.loads(session.transcript_json)
        except Exception:
            pass
            
    # If starting out, create first AI greeting if empty
    if not transcript:
        transcript.append({
            "role": "assistant",
            "content": f"Hello! Let's start the interview for the {session.job_title} role. Tell me about yourself.",
            "time": datetime.now().strftime("%I:%M %p")
        })
        
    # Append user message
    user_msg = payload.message.strip()
    transcript.append({
        "role": "user",
        "content": user_msg,
        "time": datetime.now().strftime("%I:%M %p")
    })
    
    # Generate dynamic AI response and evaluate
    from app.services.ai_service import AIService
    
    # We pass the transcript history and the user's latest answer
    eval_result = AIService.generate_dynamic_response(
        job_title=session.job_title,
        conversation_history=transcript,
        candidate_answer=user_msg,
        max_turns=6
    )
    
    # Append AI message
    ai_response = eval_result["ai_response"]
    transcript.append({
        "role": "assistant",
        "content": ai_response,
        "time": datetime.now().strftime("%I:%M %p")
    })
    
    # Save transcript
    session.transcript_json = json.dumps(transcript)
    session.status = "in_progress"
    
    # Save Response model to store scores (using dummy question ID for now since we bypass Question list)
    comm_score = eval_result["communication_score"]
    tech_score = eval_result["technical_score"]
    conf_score = eval_result["confidence_score"]
    prof_score = eval_result["professionalism_score"]
    overall_score = (comm_score * 0.30) + (conf_score * 0.25) + (tech_score * 0.30) + (prof_score * 0.15)
    
    db_response = models.Response(
        session_id=session.id,
        question_id=f"DYN-{len(transcript)}", # Dummy dynamic question ID
        transcript=user_msg,
        communication_score=comm_score,
        confidence_score=conf_score,
        technical_score=tech_score,
        professionalism_score=prof_score,
        overall_score=overall_score,
        duration_seconds=payload.duration_seconds or 15
    )
    db.add(db_response)
    db.commit()
    
    # If concluded, auto-complete
    if eval_result.get("is_concluded"):
        session.status = "completed"
        session.completed_at = datetime.utcnow()
        db.commit()
        
        # Calculate scorecard
        responses = db.query(models.Response).filter(models.Response.session_id == session.id).all()
        if responses:
            avg_comm = sum(r.communication_score or 0 for r in responses) / len(responses)
            avg_conf = sum(r.confidence_score or 0 for r in responses) / len(responses)
            avg_tech = sum(r.technical_score or 0 for r in responses) / len(responses)
            avg_prof = sum(r.professionalism_score or 0 for r in responses) / len(responses)
            avg_overall = (avg_comm * 0.30) + (avg_conf * 0.25) + (avg_tech * 0.30) + (avg_prof * 0.15)
            
            qa_list = []
            for i in range(1, len(transcript), 2):
                if i+1 < len(transcript):
                    qa_list.append({
                        "question": transcript[i-1]["content"],
                        "answer": transcript[i]["content"]
                    })
            
            feedback_data = AIService.generate_session_feedback(session.job_title, qa_list)
            
            rep_public_id = utils.generate_sequential_id(db, models.Feedback, "REP")
            db_feedback = models.Feedback(
                public_id=rep_public_id,
                session_id=session.id,
                communication_grade=round(avg_comm, 1),
                confidence_grade=round(avg_conf, 1),
                technical_grade=round(avg_tech, 1),
                professionalism_grade=round(avg_prof, 1),
                overall_grade=round(avg_overall, 1),
                strengths=feedback_data["strengths"],
                weaknesses=feedback_data["weaknesses"],
                suggestions=feedback_data["suggestions"],
                learning_resources=feedback_data["learning_resources"]
            )
            db.add(db_feedback)
            db.commit()
            
    return {
        "ai_response": ai_response,
        "is_concluded": eval_result.get("is_concluded"),
        "transcript": transcript
    }

@router.post("/sessions/{session_id}/proctoring-events", response_model=schemas.ProctoringEventResponse)
def log_proctoring_event(
    session_id: str,
    event_in: schemas.ProctoringEventCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
        
    db_event = models.ProctoringEvent(
        session_id=session.id,
        event_type=event_in.event_type,
        details=event_in.details
    )
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    
    db_event.session_id = session.public_id
    return db_event

@router.get("/sessions/{session_id}/proctoring-events", response_model=List[schemas.ProctoringEventResponse])
def get_proctoring_events(
    session_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if current_user.role == "candidate" and session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
        
    events = db.query(models.ProctoringEvent).filter(models.ProctoringEvent.session_id == session.id).order_by(models.ProctoringEvent.timestamp.asc()).all()
    for e in events:
        e.session_id = session.public_id
    return events


@router.post("/sessions/{session_id}/transcript")
def save_transcript(
    session_id: str,
    payload: dict,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Save/update the full transcript JSON for a session."""
    import json
    session = db.query(models.InterviewSession).filter(
        models.InterviewSession.id == session_id,
        models.InterviewSession.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    session.transcript_json = json.dumps(payload.get("entries", []))
    db.commit()
    return {"success": True, "message": "Transcript saved"}


@router.get("/sessions/{session_id}/transcript")
def get_transcript(
    session_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the transcript for a session."""
    import json
    session = db.query(models.InterviewSession).filter(
        models.InterviewSession.id == session_id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    entries = json.loads(session.transcript_json) if session.transcript_json else []
    return {"session_id": session_id, "entries": entries}


@router.post("/sessions/{session_id}/complete")
def complete_session(
    session_id: str,
    payload: dict,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Mark a session as completed and optionally save final transcript."""
    import json
    session = db.query(models.InterviewSession).filter(
        models.InterviewSession.id == session_id,
        models.InterviewSession.user_id == current_user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    session.status = "completed"
    session.completed_at = datetime.utcnow()
    if payload.get("transcript"):
        session.transcript_json = json.dumps(payload["transcript"])
    if payload.get("duration_minutes"):
        session.duration_minutes = payload["duration_minutes"]
    db.commit()
    db.refresh(session)
    return {"success": True, "session_id": session_id, "status": "completed"}


@router.get("/join/{identifier}")
def join_interview_by_id(
    identifier: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Join interview by SmartHire ID, Interview public_id, or invite_code."""
    # Try as interview public_id
    interview = db.query(models.Interview).filter(models.Interview.public_id == identifier).first()
    if not interview:
        # Try as invite_code
        interview = db.query(models.Interview).filter(models.Interview.invite_code == identifier).first()
    if interview:
        return {
            "type": "interview",
            "id": interview.id,
            "public_id": interview.public_id,
            "title": interview.title,
            "invite_code": interview.invite_code,
            "status": interview.status,
        }
    # Try as candidate SmartHire ID (SH-CAN-...)
    user = db.query(models.User).filter(models.User.public_id == identifier).first()
    if user:
        sessions = db.query(models.InterviewSession).filter(
            models.InterviewSession.user_id == user.id,
            models.InterviewSession.status.in_(["pending", "in_progress"])
        ).order_by(models.InterviewSession.created_at.desc()).first()
        if sessions:
            return {
                "type": "session",
                "id": sessions.id,
                "public_id": sessions.public_id,
                "job_title": sessions.job_title,
                "status": sessions.status,
            }
    raise HTTPException(status_code=404, detail="No interview found for this ID")
