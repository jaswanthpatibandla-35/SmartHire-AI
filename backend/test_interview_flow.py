import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import uuid

from app.main import app
from app.database import Base, get_db
from app import models

# Use an in-memory SQLite DB for tests
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)

@pytest.fixture(scope="module", autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

def test_dynamic_chat_flow():
    # 1. Create User
    db = TestingSessionLocal()
    user = models.User(public_id=str(uuid.uuid4()), email="test@test.com", hashed_password="pw", full_name="Test User", role="candidate")
    db.add(user)
    db.commit()
    
    # 2. Get token
    # Wait, the login endpoint might hash the password. Let's mock a token or use the standard login.
    # To keep it simple, I'll bypass login if I can, but let's just create a test token directly if needed.
    # Or just use the test user.
    from app.routers.auth import get_password_hash
    user.hashed_password = get_password_hash("password123")
    db.commit()
    
    response = client.post("/api/auth/login", data={"username": "test@test.com", "password": "password123"})
    assert response.status_code == 200
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    
    # 3. Create Session
    session = models.InterviewSession(
        public_id=str(uuid.uuid4()),
        user_id=user.id,
        job_title="Software Engineer",
        difficulty="Mid",
        status="pending"
    )
    db.add(session)
    db.commit()
    
    # 4. Fetch initial transcript (should be empty)
    res = client.get(f"/api/interviews/sessions/{session.public_id}/transcript", headers=headers)
    assert res.status_code == 200
    assert len(res.json()["entries"]) == 0
    
    # 5. Send empty chat to get greeting
    res = client.post(f"/api/interviews/sessions/{session.public_id}/chat", headers=headers, json={"message": "", "duration_seconds": 0})
    assert res.status_code == 200
    assert "ai_response" in res.json()
    
    # 6. Send actual chat
    res = client.post(f"/api/interviews/sessions/{session.public_id}/chat", headers=headers, json={"message": "I have 5 years of React experience.", "duration_seconds": 10})
    assert res.status_code == 200
    assert len(res.json()["transcript"]) == 4
    assert res.json()["is_concluded"] is False
    
    # 7. Check if Responses are saved
    responses = db.query(models.Response).filter(models.Response.session_id == session.id).all()
    assert len(responses) > 0
    
    # 8. Force conclude
    for _ in range(5):
        res = client.post(f"/api/interviews/sessions/{session.public_id}/chat", headers=headers, json={"message": "I know python.", "duration_seconds": 5})
        if res.json().get("is_concluded"):
            break
            
    assert res.json().get("is_concluded") is True
    
    # 9. Verify session status and feedback
    db.refresh(session)
    assert session.status == "completed"
    
    feedback = db.query(models.Feedback).filter(models.Feedback.session_id == session.id).first()
    assert feedback is not None
    assert feedback.overall_grade > 0
