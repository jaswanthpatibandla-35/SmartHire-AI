import json
import logging
from typing import Dict
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app import models
from jose import jwt, JWTError
import os

router = APIRouter(
    prefix="/api/ws",
    tags=["ws_messaging"]
)

logger = logging.getLogger(__name__)
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "fallback_secret_for_local_dev")
ALGORITHM = "HS256"

class MessagingConnectionManager:
    def __init__(self):
        # Maps user_id -> WebSocket
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        self.active_connections[user_id] = websocket
        logger.info(f"User {user_id} connected to messaging WS.")
        
        # Broadcast online status optionally
        await self.broadcast_status(user_id, "online")

    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
            logger.info(f"User {user_id} disconnected from messaging WS.")
            # We must run this async somehow, but disconnect is sync here
            # In a real app we might handle offline broadcasts in the exception block.

    async def send_personal_message(self, message: dict, user_id: str):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_text(json.dumps(message))

    async def broadcast_status(self, user_id: str, status: str):
        # Simple broadcast to all, ideally should only broadcast to connected friends
        msg = json.dumps({"type": "status", "user_id": user_id, "status": status})
        for uid, conn in self.active_connections.items():
            if uid != user_id:
                try:
                    await conn.send_text(msg)
                except:
                    pass

manager = MessagingConnectionManager()

def decode_token(token: str, db: Session):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            return None
        user = db.query(models.User).filter(models.User.email == email).first()
        return user
    except JWTError:
        return None

@router.websocket("/chat")
async def websocket_messaging_endpoint(
    websocket: WebSocket,
    token: str = Query(None),
    db: Session = Depends(get_db)
):
    if not token:
        await websocket.close(code=1008)
        return
        
    user = decode_token(token, db)
    if not user:
        await websocket.close(code=1008)
        return

    await manager.connect(websocket, user.id)
    
    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            msg_type = payload.get("type")
            
            if msg_type == "chat":
                receiver_id = payload.get("receiver_id")
                conversation_id = payload.get("conversation_id")
                content = payload.get("message")
                
                # Save to database
                new_msg = models.Message(
                    conversation_id=conversation_id,
                    sender_id=user.id,
                    receiver_id=receiver_id,
                    message=content,
                    read_status="Sent"
                )
                db.add(new_msg)
                db.commit()
                db.refresh(new_msg)
                
                # Send to receiver if online
                out_msg = {
                    "type": "chat",
                    "message_id": new_msg.id,
                    "conversation_id": conversation_id,
                    "sender_id": user.id,
                    "message": content,
                    "created_at": new_msg.created_at.isoformat()
                }
                
                await manager.send_personal_message(out_msg, receiver_id)
                # Echo back to sender for confirmation
                await manager.send_personal_message(out_msg, user.id)
                
            elif msg_type == "typing":
                receiver_id = payload.get("receiver_id")
                await manager.send_personal_message({
                    "type": "typing",
                    "sender_id": user.id
                }, receiver_id)
                
            elif msg_type == "read":
                message_id = payload.get("message_id")
                # Update DB
                msg = db.query(models.Message).filter(models.Message.id == message_id).first()
                if msg and msg.receiver_id == user.id:
                    msg.read_status = "Read"
                    db.commit()
                    # Notify sender it was read
                    await manager.send_personal_message({
                        "type": "read_receipt",
                        "message_id": message_id
                    }, msg.sender_id)
                
    except WebSocketDisconnect:
        manager.disconnect(user.id)
        # Broadcast offline
        msg = json.dumps({"type": "status", "user_id": user.id, "status": "offline"})
        for uid, conn in manager.active_connections.items():
            try:
                await conn.send_text(msg)
            except:
                pass
