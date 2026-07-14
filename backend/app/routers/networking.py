from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List
import uuid

from app import models, schemas
from app.database import get_db
from app.routers.auth import get_current_user

router = APIRouter(
    prefix="/api/networking",
    tags=["networking"]
)

# --- Profile Endpoints ---

@router.get("/profile", response_model=schemas.UserResponse)
def get_my_profile(current_user: models.User = Depends(get_current_user)):
    return current_user

@router.put("/profile", response_model=schemas.UserResponse)
def update_profile(
    profile_data: schemas.UserUpdate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(get_current_user)
):
    update_data = profile_data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(current_user, key, value)
    
    db.commit()
    db.refresh(current_user)
    return current_user

# --- Candidate Search & Public Profile ---

@router.get("/search", response_model=List[schemas.UserResponse])
def search_candidates(
    q: str = "",
    role: str = "",
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    query = db.query(models.User).filter(models.User.role == "candidate", models.User.id != current_user.id)
    
    if q:
        query = query.filter(
            or_(
                models.User.full_name.ilike(f"%{q}%"),
                models.User.public_id.ilike(f"%{q}%"),
                models.User.email.ilike(f"%{q}%")
            )
        )
    if role:
        query = query.filter(models.User.preferred_job_role.ilike(f"%{role}%"))
        
    users = query.limit(50).all()
    
    # Strip private info based on visibility settings
    for user in users:
        settings = user.visibility_settings or {}
        if not settings.get("email", False):
            user.email = "Hidden"
        if not settings.get("phone", False):
            user.phone_number = "Hidden"
    
    return users

@router.get("/profile/{public_id}", response_model=schemas.UserResponse)
def get_public_profile(
    public_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    user = db.query(models.User).filter(models.User.public_id == public_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    settings = user.visibility_settings or {}
    if not settings.get("email", False):
        user.email = "Hidden"
    if not settings.get("phone", False):
        user.phone_number = "Hidden"
        
    return user

# --- Connections ---

@router.post("/connections/request", response_model=schemas.ConnectionResponse)
def send_connection_request(
    receiver_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    # Check if receiver exists
    receiver = db.query(models.User).filter(models.User.id == receiver_id).first()
    if not receiver:
        raise HTTPException(status_code=404, detail="Receiver not found")
        
    # Check if connection already exists
    existing = db.query(models.Connection).filter(
        or_(
            (models.Connection.sender_id == current_user.id) & (models.Connection.receiver_id == receiver_id),
            (models.Connection.sender_id == receiver_id) & (models.Connection.receiver_id == current_user.id)
        )
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Connection already exists or is pending")
        
    conn = models.Connection(
        sender_id=current_user.id,
        receiver_id=receiver_id,
        status="Pending"
    )
    db.add(conn)
    
    # Create notification for receiver
    notif = models.Notification(
        public_id=f"notif-{uuid.uuid4()}",
        user_id=receiver_id,
        title="New Connection Request",
        message=f"{current_user.full_name} sent you a connection request."
    )
    db.add(notif)
    
    db.commit()
    db.refresh(conn)
    return conn

@router.post("/connections/{connection_id}/accept", response_model=schemas.ConnectionResponse)
def accept_connection(
    connection_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    conn = db.query(models.Connection).filter(models.Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    if conn.receiver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to accept this request")
        
    conn.status = "Accepted"
    
    # Create conversation
    convo = models.Conversation(
        candidate_one=conn.sender_id,
        candidate_two=conn.receiver_id
    )
    db.add(convo)
    
    # Notify sender
    notif = models.Notification(
        public_id=f"notif-{uuid.uuid4()}",
        user_id=conn.sender_id,
        title="Connection Accepted",
        message=f"{current_user.full_name} accepted your connection request."
    )
    db.add(notif)
    
    db.commit()
    db.refresh(conn)
    return conn

@router.post("/connections/{connection_id}/reject")
def reject_connection(
    connection_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    conn = db.query(models.Connection).filter(models.Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(status_code=404, detail="Connection not found")
    if conn.receiver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    db.delete(conn)
    db.commit()
    return {"message": "Connection rejected"}

@router.get("/connections", response_model=List[schemas.ConnectionResponse])
def get_connections(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    conns = db.query(models.Connection).filter(
        or_(
            models.Connection.sender_id == current_user.id,
            models.Connection.receiver_id == current_user.id
        )
    ).all()
    return conns

# --- Messaging / Conversations ---

@router.get("/conversations", response_model=List[schemas.ConversationResponse])
def get_conversations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    convos = db.query(models.Conversation).filter(
        or_(
            models.Conversation.candidate_one == current_user.id,
            models.Conversation.candidate_two == current_user.id
        )
    ).all()
    
    for c in convos:
        # Attach the other user
        if c.candidate_one == current_user.id:
            c.other_user = c.user_two
        else:
            c.other_user = c.user_one
            
        # Attach last message
        last_msg = db.query(models.Message).filter(models.Message.conversation_id == c.id).order_by(models.Message.created_at.desc()).first()
        c.last_message = last_msg
        
    return convos

@router.get("/conversations/{conversation_id}/messages", response_model=List[schemas.MessageResponse])
def get_messages(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    convo = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    if not convo:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if convo.candidate_one != current_user.id and convo.candidate_two != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    messages = db.query(models.Message).filter(models.Message.conversation_id == conversation_id).order_by(models.Message.created_at.asc()).all()
    return messages
