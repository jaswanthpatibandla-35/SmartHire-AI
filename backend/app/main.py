"""
SmartHire AI — main.py
CRITICAL: load_dotenv() MUST be called FIRST before ANY other imports
so that os.getenv() calls in email_service.py get the real values.
"""
# ── STEP 1: Load .env BEFORE any app imports ──────────────────
import os
from pathlib import Path
from dotenv import load_dotenv

_env_path = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=_env_path, override=True)

# ── STEP 2: Now import the rest ───────────────────────────────
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import auth, resumes, interviews, dashboard, face, webauthn, companies, notifications, sharing, search, ws_interviews, networking, ws_messaging
from app.routers import email as email_router

# Initialize database tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SmartHire AI API",
    description="AI-Powered Mock Interview and Candidate Assessment Platform API",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(email_router.router)   # email test + admin
app.include_router(resumes.router)
app.include_router(resumes.singular_router)
app.include_router(interviews.router)
app.include_router(ws_interviews.router)
app.include_router(dashboard.router)
app.include_router(face.router)
app.include_router(webauthn.router)
app.include_router(companies.router)
app.include_router(notifications.router)
app.include_router(sharing.router)
app.include_router(search.router)
app.include_router(networking.router)
app.include_router(ws_messaging.router)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "Welcome to SmartHire AI API v2",
        "docs_url": "/docs"
    }
