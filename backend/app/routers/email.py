"""
SmartHire AI — Email Router
============================
Endpoints:
  POST /api/email/test        — Send a test email (admin only)
  GET  /api/email/config      — View current SMTP config (admin only)
  GET  /api/email/smtp-check  — Test SMTP connection without sending (admin only)
  GET  /api/email/logs        — View recent email audit logs (admin only)
"""

import logging
import os
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr

from app.database import get_db
from app import models
from app.services.email_service import (
    test_smtp_connection,
    send_test_email,
    _check_config,
)
from app.routers.auth import get_current_user

logger = logging.getLogger("smarthire.email.router")

router = APIRouter(prefix="/api/email", tags=["Email"])


# ─────────────────────────────────────────────────────────────
# Admin-only gate
# ─────────────────────────────────────────────────────────────
def require_admin(current_user: models.User = Depends(get_current_user)):
    if current_user.role not in ("admin", "superadmin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required."
        )
    return current_user


# ─────────────────────────────────────────────────────────────
# Request schemas
# ─────────────────────────────────────────────────────────────
class TestEmailRequest(BaseModel):
    to_email: EmailStr


# ─────────────────────────────────────────────────────────────
# POST /api/email/test
# Sends a real test email and reports the actual result.
# ─────────────────────────────────────────────────────────────
@router.post("/test")
async def send_test_email_endpoint(
    payload: TestEmailRequest,
    current_user: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Send a test email to verify SMTP configuration.
    Returns the real delivery result — never fakes success.
    """
    logger.info(f"[EMAIL-API] Test email requested by {current_user.email} → {payload.to_email}")

    # 1. First validate config without sending
    cfg_check = _check_config()
    if not cfg_check["ok"]:
        return {
            "success": False,
            "stage": "config_validation",
            "error": cfg_check["error"],
            "smtp_config": cfg_check["config"],
            "message": "SMTP is not configured. Update backend/.env and restart the server.",
        }

    # 2. Attempt actual delivery
    result = await send_test_email(payload.to_email)

    # 3. Log to audit trail
    audit = models.AuditLog(
        user_id=current_user.id,
        action="email_test",
        details=(
            f"Test email to {payload.to_email} | "
            f"sent={result['sent']} | "
            f"attempts={result.get('attempts', 0)} | "
            f"error={result.get('error', 'none')}"
        )
    )
    db.add(audit)
    db.commit()

    if result["sent"]:
        logger.info(f"[EMAIL-API] ✅ Test email delivered to {payload.to_email}")
        return {
            "success": True,
            "stage": "delivered",
            "message": f"Test email successfully delivered to {payload.to_email}. SMTP is working!",
            "attempts": result.get("attempts", 1),
            "provider": result.get("provider"),
        }
    else:
        logger.error(f"[EMAIL-API] ❌ Test email failed: {result.get('error')}")
        return {
            "success": False,
            "stage": "smtp_delivery",
            "error": result.get("error", "Unknown delivery error"),
            "attempts": result.get("attempts", 0),
            "provider": result.get("provider"),
            "message": "SMTP delivery failed. See 'error' field for details.",
            "fix_guide": _get_fix_guide(result.get("error", "")),
        }


# ─────────────────────────────────────────────────────────────
# GET /api/email/smtp-check
# Tests SMTP connection WITHOUT sending an email
# ─────────────────────────────────────────────────────────────
@router.get("/smtp-check")
def smtp_check(current_user: models.User = Depends(require_admin)):
    """
    Test SMTP connection handshake and authentication.
    Does NOT send any email. Returns detailed step-by-step results.
    """
    logger.info(f"[EMAIL-API] SMTP check requested by {current_user.email}")
    result = test_smtp_connection()
    return {
        "overall_status": "ok" if result["overall"] else "failed",
        "steps": {
            "config_valid": result["config_valid"],
            "dns_resolved": result["dns_ok"],
            "tcp_connected": result["tcp_connected"],
            "tls_ok": result["tls_ok"],
            "authenticated": result["auth_ok"],
        },
        "error": result.get("error"),
        "provider_hint": result.get("provider_hint"),
        "smtp_config": result.get("config", {}),
    }


# ─────────────────────────────────────────────────────────────
# GET /api/email/config
# View current SMTP config (redacts password)
# ─────────────────────────────────────────────────────────────
@router.get("/config")
def get_email_config(current_user: models.User = Depends(require_admin)):
    """View current SMTP configuration (password is redacted)."""
    chk = _check_config()
    cfg = chk["config"]
    username = cfg.get("username", "")
    password_raw = os.environ.get("SMTP_PASSWORD", "")

    if not password_raw or password_raw == "your_16_char_app_password":
        pwd_status = "❌ Not configured"
    elif len(password_raw) < 10:
        pwd_status = "⚠ Too short — may be invalid"
    else:
        masked = password_raw[:2] + "*" * (len(password_raw) - 4) + password_raw[-2:]
        pwd_status = f"✅ Set ({masked})"

    return {
        "configured": chk["ok"],
        "config_error": chk["error"],
        "smtp": {
            "host":         cfg.get("host"),
            "port":         cfg.get("port"),
            "use_tls":      cfg.get("use_tls"),
            "username":     username if username else "❌ Not set",
            "password":     pwd_status,
            "from_name":    cfg.get("from_name"),
            "from_address": cfg.get("from_address") if cfg.get("from_address") else "❌ Not set",
        },
        "frontend_url": cfg.get("frontend_url"),
        "provider_hint": _get_provider_hint(cfg.get("host", "")),
        "env_file": "backend/.env",
        "required_vars": [
            "SMTP_HOST", "SMTP_PORT", "SMTP_USE_TLS",
            "SMTP_USERNAME", "SMTP_PASSWORD",
            "EMAIL_FROM_NAME", "EMAIL_FROM_ADDRESS",
            "FRONTEND_URL",
        ],
    }


# ─────────────────────────────────────────────────────────────
# GET /api/email/logs
# View recent email audit log entries
# ─────────────────────────────────────────────────────────────
@router.get("/logs")
def get_email_logs(
    limit: int = 50,
    current_user: models.User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """View the last N email-related events from the audit log."""
    email_actions = ("email_test", "resend_verification", "register", "email_verified")
    logs = (
        db.query(models.AuditLog)
        .filter(models.AuditLog.action.in_(email_actions))
        .order_by(models.AuditLog.timestamp.desc())
        .limit(limit)
        .all()
    )
    return {
        "total": len(logs),
        "logs": [
            {
                "id":        log.id,
                "action":    log.action,
                "details":   log.details,
                "user_id":   log.user_id,
                "timestamp": log.timestamp.isoformat() if log.timestamp else None,
            }
            for log in logs
        ],
    }


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────
def _get_fix_guide(error_str: str) -> str:
    error_lower = error_str.lower()
    if "authentication" in error_lower or "credentials" in error_lower or "535" in error_lower:
        return (
            "Authentication failed. "
            "Gmail: Go to myaccount.google.com/apppasswords and generate a new App Password. "
            "Make sure 2-Step Verification is enabled. Use the 16-char password as SMTP_PASSWORD."
        )
    if "connect" in error_lower or "refused" in error_lower:
        return (
            "Cannot connect to SMTP server. "
            "Check SMTP_HOST and SMTP_PORT in .env. "
            "For Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USE_TLS=true"
        )
    if "timeout" in error_lower:
        return (
            "Connection timed out. "
            "Your network or firewall may be blocking outbound SMTP (port 587). "
            "Try a different network or contact your ISP."
        )
    if "dns" in error_lower or "hostname" in error_lower:
        return "DNS resolution failed. Check SMTP_HOST spelling in .env."
    if "not configured" in error_lower or "placeholder" in error_lower:
        return (
            "Open backend/.env and set:\n"
            "  SMTP_USERNAME=your_gmail@gmail.com\n"
            "  SMTP_PASSWORD=your_16_char_app_password\n"
            "Then restart the backend server."
        )
    return "Check SMTP credentials and network connectivity. Review backend server logs for details."


def _get_provider_hint(host: str) -> str:
    hints = {
        "smtp.gmail.com":                         "Gmail: port 587, STARTTLS, App Password required",
        "smtp-mail.outlook.com":                  "Outlook/Hotmail: port 587, STARTTLS",
        "smtp.office365.com":                     "Office 365: port 587, STARTTLS",
        "smtp.sendgrid.net":                      "SendGrid: username='apikey', password=API Key",
        "smtp.mailgun.org":                       "Mailgun: username=postmaster@domain, password=SMTP password",
        "email-smtp.us-east-1.amazonaws.com":     "AWS SES: Generate SMTP credentials in SES Console",
    }
    for key, hint in hints.items():
        if key in host:
            return hint
    return "Check your provider's SMTP documentation"
