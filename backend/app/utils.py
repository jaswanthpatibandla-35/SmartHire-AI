import os
import secrets
import hashlib
from datetime import datetime, timedelta
from typing import Optional
from jose import jwt, JWTError
from dotenv import load_dotenv

# Load .env from the backend root (two levels up from utils.py inside app/)
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

# Security Configuration
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "09d25e094faa6ca2556c818166b7a9563b93f7099f6f0f4caa6cf63b88e8d3e7")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 1 day

import bcrypt

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False

def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None

# --- SmartHire Enterprise Unique Identity System Helpers ---
import random
import string

def generate_sequential_id(db, model, prefix: str, role: Optional[str] = None) -> str:
    """Generates a sequential public ID format, e.g. SH-CAN-2026-000001"""
    query = db.query(model)
    if role and hasattr(model, 'role'):
        query = query.filter(model.role == role)
    count = query.count()
    year = datetime.utcnow().year
    
    # Robust collision detection
    while True:
        candidate_id = f"{prefix}-{year}-{(count + 1):06d}"
        if not db.query(model).filter(model.public_id == candidate_id).first():
            return candidate_id
        count += 1

def generate_invite_code(prefix: str) -> str:
    """Generates random invitation codes, e.g. TECH-Q8L6M2"""
    code = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"{prefix.upper()}-{code}"

def generate_random_code(prefix: str, length: int = 6) -> str:
    """Generates random code identifiers, e.g. REF-H48D9A"""
    code = "".join(random.choices(string.ascii_uppercase + string.digits, k=length))
    return f"{prefix.upper()}-{code}"

# ─────────────────────────────────────────────────────────────
# Email Verification Token Helpers
# ─────────────────────────────────────────────────────────────
EMAIL_VERIFY_EXPIRY_HOURS = 24
RESEND_COOLDOWN_SECONDS   = int(os.getenv("RESEND_EMAIL_COOLDOWN_SECONDS", "60"))
MAX_RESEND_ATTEMPTS       = int(os.getenv("MAX_RESEND_ATTEMPTS", "5"))

def generate_email_verify_token() -> str:
    """
    Generate a cryptographically secure URL-safe token.
    Returns the raw token (store its SHA-256 hash in DB).
    """
    return secrets.token_urlsafe(48)   # 64-char URL-safe string

def hash_token(raw_token: str) -> str:
    """Hash a raw token with SHA-256 before storing in DB."""
    return hashlib.sha256(raw_token.encode()).hexdigest()

def token_expiry() -> datetime:
    """Returns the expiry datetime (24h from now, UTC)."""
    return datetime.utcnow() + timedelta(hours=EMAIL_VERIFY_EXPIRY_HOURS)

def check_resend_rate_limit(user) -> tuple[bool, str]:
    """
    Returns (allowed: bool, reason: str).
    Checks both per-request cooldown and total max attempts.
    """
    now = datetime.utcnow()

    if (user.resend_count or 0) >= MAX_RESEND_ATTEMPTS:
        return False, (
            f"Maximum resend limit ({MAX_RESEND_ATTEMPTS}) reached. "
            "Please contact support if you haven't received your email."
        )

    if user.last_resend_at:
        elapsed = (now - user.last_resend_at).total_seconds()
        if elapsed < RESEND_COOLDOWN_SECONDS:
            wait = int(RESEND_COOLDOWN_SECONDS - elapsed)
            return False, f"Please wait {wait} seconds before requesting another email."

    return True, "ok"
