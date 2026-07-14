from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from typing import Dict, List, Any
import json
import logging
import asyncio
from datetime import datetime

from app.database import get_db
from app import models, utils
from app.services.ai_service import AIService

logger = logging.getLogger("smarthire.ws")

router = APIRouter(prefix="/api/ws/interviews", tags=["WebSocket Interviews"])

# WebSocket Connection Manager
class ConnectionManager:
    def __init__(self):
        # Maps session_id -> WebSocket
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, websocket: WebSocket, session_id: str):
        await websocket.accept()
        self.active_connections[session_id] = websocket
        logger.info(f"WebSocket connected: Session {session_id}")

    def disconnect(self, session_id: str):
        if session_id in self.active_connections:
            del self.active_connections[session_id]
            logger.info(f"WebSocket disconnected: Session {session_id}")

    async def send_personal_message(self, message: dict, session_id: str):
        if session_id in self.active_connections:
            await self.active_connections[session_id].send_json(message)

manager = ConnectionManager()

def get_current_user_ws(token: str = Query(None), db: Session = Depends(get_db)):
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")
    payload = utils.decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    email = payload.get("sub")
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user

@router.websocket("/{session_id}")
async def websocket_interview_endpoint(
    websocket: WebSocket, 
    session_id: str,
    token: str = Query(None),
    db: Session = Depends(get_db)
):
    try:
        user = get_current_user_ws(token, db)
    except Exception as e:
        await websocket.close(code=1008)
        return

    # Verify session
    session = db.query(models.InterviewSession).filter(models.InterviewSession.public_id == session_id).first()
    if not session:
        await websocket.close(code=1008)
        return

    if user.role == "candidate" and session.user_id != user.id:
        await websocket.close(code=1008)
        return

    # Fetch resume context
    resume = db.query(models.Resume).filter(models.Resume.user_id == user.id).order_by(models.Resume.created_at.desc()).first()
    resume_context = ""
    if resume:
        resume_context = f"Skills: {resume.skills}\nExperience: {resume.experience}\nProjects: {resume.projects}"

    await manager.connect(websocket, session_id)

    # Initial state sync
    transcript = []
    if session.transcript_json:
        try:
            transcript = json.loads(session.transcript_json)
        except Exception:
            pass

    # If new interview, generate first greeting
    if not transcript:
        first_msg = {
            "role": "assistant",
            "content": f"Hello {user.full_name.split()[0]}! Welcome to your interview for the {session.job_title} role. Tell me a bit about yourself.",
            "time": datetime.now().strftime("%I:%M %p")
        }
        transcript.append(first_msg)
        session.transcript_json = json.dumps(transcript)
        session.status = "in_progress"
        db.commit()
        await manager.send_personal_message({"type": "chat", "message": first_msg}, session_id)
    else:
        # Sync existing history
        for msg in transcript:
            await manager.send_personal_message({"type": "chat", "message": msg}, session_id)

    try:
        while True:
            # Wait for candidate message
            data = await websocket.receive_json()
            action = data.get("action")
            
            if action == "chat":
                user_msg_text = data.get("message", "").strip()
                if not user_msg_text:
                    continue
                
                # Append user msg
                user_msg_obj = {
                    "role": "user",
                    "content": user_msg_text,
                    "time": datetime.now().strftime("%I:%M %p")
                }
                transcript.append(user_msg_obj)
                session.transcript_json = json.dumps(transcript)
                db.commit()

                # Notify client that AI is thinking
                await manager.send_personal_message({"type": "thinking"}, session_id)

                # Offload AI generation to thread to avoid blocking WS loop
                loop = asyncio.get_event_loop()
                eval_result = await loop.run_in_executor(
                    None,
                    AIService.generate_dynamic_response,
                    session.job_title,
                    transcript,
                    user_msg_text,
                    resume_context,
                    6 # max_turns
                )

                ai_text = eval_result["ai_response"]
                ai_msg_obj = {
                    "role": "assistant",
                    "content": ai_text,
                    "time": datetime.now().strftime("%I:%M %p")
                }
                transcript.append(ai_msg_obj)
                
                # Update session DB
                session.transcript_json = json.dumps(transcript)
                
                # Save Response
                db_response = models.Response(
                    session_id=session.id,
                    question_id=f"DYN-{len(transcript)}",
                    transcript=user_msg_text,
                    communication_score=eval_result["communication_score"],
                    confidence_score=eval_result["confidence_score"],
                    technical_score=eval_result["technical_score"],
                    professionalism_score=eval_result["professionalism_score"],
                    duration_seconds=data.get("duration_seconds", 15)
                )
                db.add(db_response)

                if eval_result.get("is_concluded"):
                    session.status = "completed"
                    session.completed_at = datetime.utcnow()
                    await manager.send_personal_message({"type": "concluded"}, session_id)
                    
                    # Generate Final Report Scorecard automatically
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
                        
                        feedback_data = await loop.run_in_executor(
                            None,
                            AIService.generate_session_feedback,
                            session.job_title,
                            qa_list
                        )
                        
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
                        
                        # Generate Notification
                        notif_public_id = utils.generate_sequential_id(db, models.Notification, "NOT")
                        db_notif = models.Notification(
                            public_id=notif_public_id,
                            user_id=user.id,
                            title="Interview Completed",
                            message=f"Assessment scorecard {rep_public_id} has been generated successfully."
                        )
                        db.add(db_notif)

                db.commit()

                # Send AI message
                await manager.send_personal_message({"type": "chat", "message": ai_msg_obj}, session_id)

            elif action == "ping":
                await manager.send_personal_message({"type": "pong"}, session_id)

    except WebSocketDisconnect:
        manager.disconnect(session_id)
    except Exception as e:
        logger.error(f"WebSocket error in session {session_id}: {str(e)}")
        manager.disconnect(session_id)
