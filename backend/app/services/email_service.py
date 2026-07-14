"""
SmartHire AI — Email Service (Production-Ready)
=================================================
CRITICAL FIX: All config is read LAZILY (inside functions) so that
load_dotenv() in main.py has time to populate os.environ before
these values are used. Module-level os.getenv() calls are the
classic "stale env var" bug.

Providers supported:
  • Gmail SMTP (STARTTLS port 587) — development
  • Outlook / Office 365 SMTP       — development / corporate
  • SendGrid SMTP relay             — production
  • Mailgun SMTP relay              — production
  • AWS SES SMTP                    — production

Features:
  • Lazy config loading (no stale values)
  • Real send status returned to caller — never lies
  • Exponential-backoff retry (3 attempts)
  • Detailed structured logging at every step
  • SMTP connection test (used by /api/email/test)
  • Beautiful HTML email templates
"""

import os
import logging
import smtplib
import socket
import time
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from datetime import datetime
from typing import Optional
import asyncio

logger = logging.getLogger("smarthire.email")

MAX_RETRIES  = 3
RETRY_DELAY  = 2   # base seconds (doubles each attempt)
SMTP_TIMEOUT = 20  # seconds per connection attempt


# ─────────────────────────────────────────────────────────────
# Lazy config loader — reads from os.environ at call time
# NEVER at module import time (avoids stale-env-var bug)
# ─────────────────────────────────────────────────────────────
def _cfg():
    """Return current SMTP config from environment."""
    return {
        "host":         os.environ.get("SMTP_HOST",         "smtp.gmail.com"),
        "port":         int(os.environ.get("SMTP_PORT",     "587")),
        "use_tls":      os.environ.get("SMTP_USE_TLS",      "true").lower() == "true",
        "username":     os.environ.get("SMTP_USERNAME",     ""),
        "password":     os.environ.get("SMTP_PASSWORD",     ""),
        "from_name":    os.environ.get("EMAIL_FROM_NAME",   "SmartHire AI"),
        "from_address": os.environ.get("EMAIL_FROM_ADDRESS",""),
        "frontend_url": os.environ.get("FRONTEND_URL",      "http://localhost:5173"),
    }

PLACEHOLDER_USERNAMES = {"", "your_gmail@gmail.com"}
PLACEHOLDER_PASSWORDS = {"", "your_16_char_app_password"}


def _check_config() -> dict:
    """
    Validate SMTP config.
    Returns {"ok": bool, "error": str | None, "config": dict}
    """
    cfg = _cfg()
    if cfg["username"] in PLACEHOLDER_USERNAMES:
        return {
            "ok": False,
            "error": (
                "SMTP_USERNAME is not configured. "
                "Open backend/.env and set SMTP_USERNAME to your email address."
            ),
            "config": cfg,
        }
    if cfg["password"] in PLACEHOLDER_PASSWORDS:
        return {
            "ok": False,
            "error": (
                "SMTP_PASSWORD is not configured. "
                "Open backend/.env and set SMTP_PASSWORD to your App Password "
                "(Gmail: myaccount.google.com/apppasswords)."
            ),
            "config": cfg,
        }
    if not cfg["from_address"] or cfg["from_address"] in PLACEHOLDER_USERNAMES:
        cfg["from_address"] = cfg["username"]   # default to username
    return {"ok": True, "error": None, "config": cfg}


# ─────────────────────────────────────────────────────────────
# SMTP connection tester (used by /api/email/test)
# ─────────────────────────────────────────────────────────────
def test_smtp_connection() -> dict:
    """
    Attempt a real SMTP authentication handshake.
    Returns a structured result with every step's status.
    """
    result = {
        "config_valid": False,
        "dns_ok":        False,
        "tcp_connected": False,
        "tls_ok":        False,
        "auth_ok":       False,
        "overall":       False,
        "error":         None,
        "provider_hint": None,
        "config":        {},
    }

    chk = _check_config()
    result["config"] = {
        "host":     chk["config"]["host"],
        "port":     chk["config"]["port"],
        "use_tls":  chk["config"]["use_tls"],
        "username": chk["config"]["username"],
        "from":     chk["config"]["from_address"],
        # Never expose password
    }

    if not chk["ok"]:
        result["error"] = chk["error"]
        logger.error(f"[SMTP-TEST] Config check failed: {chk['error']}")
        return result

    result["config_valid"] = True
    cfg = chk["config"]

    # 1. DNS resolution
    try:
        logger.info(f"[SMTP-TEST] Resolving DNS for {cfg['host']} ...")
        socket.getaddrinfo(cfg["host"], cfg["port"])
        result["dns_ok"] = True
        logger.info(f"[SMTP-TEST] ✅ DNS resolved: {cfg['host']}")
    except socket.gaierror as e:
        result["error"] = f"DNS resolution failed for {cfg['host']}: {e}"
        logger.error(f"[SMTP-TEST] ❌ DNS failed: {e}")
        return result

    # 2. TCP + STARTTLS or SSL connection
    server = None
    try:
        logger.info(f"[SMTP-TEST] Connecting to {cfg['host']}:{cfg['port']} (TLS={cfg['use_tls']}) ...")
        if cfg["use_tls"]:
            server = smtplib.SMTP(cfg["host"], cfg["port"], timeout=SMTP_TIMEOUT)
            server.ehlo()
            server.starttls()
            server.ehlo()
            result["tls_ok"] = True
        else:
            server = smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=SMTP_TIMEOUT)
            result["tls_ok"] = True
        result["tcp_connected"] = True
        logger.info(f"[SMTP-TEST] ✅ SMTP connection established")
    except (smtplib.SMTPConnectError, ConnectionRefusedError, socket.timeout) as e:
        result["error"] = f"TCP connection failed to {cfg['host']}:{cfg['port']}: {e}"
        result["provider_hint"] = _provider_hint(cfg["host"])
        logger.error(f"[SMTP-TEST] ❌ TCP connection failed: {e}")
        return result
    except smtplib.SMTPException as e:
        result["error"] = f"SMTP protocol error: {e}"
        logger.error(f"[SMTP-TEST] ❌ SMTP error: {e}")
        return result

    # 3. Authentication
    try:
        logger.info(f"[SMTP-TEST] Authenticating as {cfg['username']} ...")
        server.login(cfg["username"], cfg["password"])
        result["auth_ok"] = True
        result["overall"] = True
        logger.info(f"[SMTP-TEST] ✅ Authentication successful for {cfg['username']}")
    except smtplib.SMTPAuthenticationError as e:
        result["error"] = (
            f"SMTP Authentication failed for {cfg['username']}. "
            f"Error: {e.smtp_error.decode() if hasattr(e, 'smtp_error') else str(e)}. "
            f"Gmail users: Use a 16-char App Password from myaccount.google.com/apppasswords — "
            f"NOT your Gmail login password."
        )
        result["provider_hint"] = _provider_hint(cfg["host"])
        logger.error(f"[SMTP-TEST] ❌ Auth failed: {e}")
    except smtplib.SMTPException as e:
        result["error"] = f"SMTP error during authentication: {e}"
        logger.error(f"[SMTP-TEST] ❌ SMTP exception during auth: {e}")
    finally:
        try:
            server.quit()
        except Exception:
            pass

    return result


def _provider_hint(host: str) -> str:
    hints = {
        "smtp.gmail.com": (
            "Gmail: Enable 2-Step Verification, then create an App Password at "
            "https://myaccount.google.com/apppasswords. Use port 587 with STARTTLS."
        ),
        "smtp-mail.outlook.com": (
            "Outlook/Hotmail: Use port 587 with STARTTLS. "
            "SMTP_USERNAME = your full Outlook email."
        ),
        "smtp.office365.com": (
            "Office 365: Use port 587 with STARTTLS. "
            "Modern Auth may require an App Password or OAuth2."
        ),
        "smtp.sendgrid.net": (
            "SendGrid: SMTP_USERNAME must be the literal string 'apikey'. "
            "SMTP_PASSWORD = your SendGrid API key."
        ),
        "smtp.mailgun.org": (
            "Mailgun: SMTP_USERNAME = postmaster@yourdomain.mailgun.org. "
            "SMTP_PASSWORD = your Mailgun SMTP password (not API key)."
        ),
        "email-smtp.us-east-1.amazonaws.com": (
            "AWS SES: Generate SMTP credentials in SES Console "
            "(they are different from IAM access keys). Use port 587 with STARTTLS."
        ),
    }
    for key, hint in hints.items():
        if key in host:
            return hint
    return "Check your SMTP provider documentation for correct credentials and port settings."


# ─────────────────────────────────────────────────────────────
# Core synchronous SMTP sender with retry + real error capture
# ─────────────────────────────────────────────────────────────
def _send_sync(to_email: str, subject: str, html_body: str) -> dict:
    """
    Send an email synchronously.
    Returns {"sent": bool, "error": str|None, "attempts": int, "provider": str}
    Always reports the REAL outcome — never lies.
    """
    chk = _check_config()
    if not chk["ok"]:
        logger.warning(f"[EMAIL] Skipping send — config invalid: {chk['error']}")
        return {"sent": False, "error": chk["error"], "attempts": 0, "provider": "none"}

    cfg = chk["config"]

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"]    = f"{cfg['from_name']} <{cfg['from_address']}>"
    msg["To"]      = to_email
    msg["X-Mailer"] = "SmartHire AI Mailer"
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    last_error = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info(
                f"[EMAIL] Attempt {attempt}/{MAX_RETRIES} → {to_email} "
                f"via {cfg['host']}:{cfg['port']} TLS={cfg['use_tls']}"
            )

            if cfg["use_tls"]:
                server = smtplib.SMTP(cfg["host"], cfg["port"], timeout=SMTP_TIMEOUT)
                server.ehlo()
                server.starttls()
                server.ehlo()
                logger.info(f"[EMAIL] STARTTLS negotiated with {cfg['host']}")
            else:
                server = smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=SMTP_TIMEOUT)
                logger.info(f"[EMAIL] SSL connected to {cfg['host']}")

            server.login(cfg["username"], cfg["password"])
            logger.info(f"[EMAIL] Authenticated as {cfg['username']}")

            refused = server.sendmail(cfg["from_address"], to_email, msg.as_string())
            server.quit()

            if refused:
                logger.warning(f"[EMAIL] ⚠ Recipient refused: {refused}")
                return {
                    "sent": False,
                    "error": f"Recipient address refused by SMTP server: {refused}",
                    "attempts": attempt,
                    "provider": cfg["host"],
                }

            logger.info(f"[EMAIL] ✅ Delivered to {to_email} on attempt {attempt}")
            return {"sent": True, "error": None, "attempts": attempt, "provider": cfg["host"]}

        except smtplib.SMTPAuthenticationError as e:
            error_msg = (
                f"SMTP Authentication failed for '{cfg['username']}'. "
                f"Gmail: Use a 16-char App Password. Detail: {e}"
            )
            logger.error(f"[EMAIL] ❌ Auth failed on attempt {attempt}: {e}")
            return {"sent": False, "error": error_msg, "attempts": attempt, "provider": cfg["host"]}

        except smtplib.SMTPRecipientsRefused as e:
            error_msg = f"Recipient address rejected: {to_email}. Detail: {e}"
            logger.error(f"[EMAIL] ❌ Recipient refused: {e}")
            return {"sent": False, "error": error_msg, "attempts": attempt, "provider": cfg["host"]}

        except smtplib.SMTPConnectError as e:
            last_error = f"Cannot connect to {cfg['host']}:{cfg['port']}. Detail: {e}"
            logger.warning(f"[EMAIL] ⚠ Connection failed on attempt {attempt}: {e}")

        except smtplib.SMTPServerDisconnected as e:
            last_error = f"SMTP server disconnected unexpectedly: {e}"
            logger.warning(f"[EMAIL] ⚠ Server disconnected on attempt {attempt}: {e}")

        except socket.timeout:
            last_error = f"SMTP connection timed out after {SMTP_TIMEOUT}s to {cfg['host']}:{cfg['port']}"
            logger.warning(f"[EMAIL] ⚠ Timeout on attempt {attempt}")

        except smtplib.SMTPException as e:
            last_error = f"SMTP protocol error: {e}"
            logger.warning(f"[EMAIL] ⚠ SMTP error on attempt {attempt}: {e}")

        except OSError as e:
            last_error = f"Network error: {e}"
            logger.warning(f"[EMAIL] ⚠ OS/network error on attempt {attempt}: {e}")

        except Exception as e:
            last_error = f"Unexpected error: {type(e).__name__}: {e}"
            logger.error(f"[EMAIL] ❌ Unexpected error on attempt {attempt}: {e}")

        if attempt < MAX_RETRIES:
            wait = RETRY_DELAY * (2 ** (attempt - 1))
            logger.info(f"[EMAIL] Retrying in {wait}s ...")
            time.sleep(wait)

    logger.error(f"[EMAIL] ❌ All {MAX_RETRIES} attempts failed for {to_email}. Last error: {last_error}")
    return {
        "sent": False,
        "error": last_error or f"All {MAX_RETRIES} delivery attempts failed.",
        "attempts": MAX_RETRIES,
        "provider": cfg["host"],
    }


# ─────────────────────────────────────────────────────────────
# Async wrapper — runs sync sender in thread pool
# ─────────────────────────────────────────────────────────────
async def _send_async(to_email: str, subject: str, html_body: str) -> dict:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _send_sync, to_email, subject, html_body)


# ─────────────────────────────────────────────────────────────
# HTML Email Templates
# ─────────────────────────────────────────────────────────────
def _build_verification_html(full_name: str, verify_url: str) -> tuple[str, str]:
    """Returns (subject, html)"""
    year = datetime.utcnow().year
    subject = "Verify your SmartHire AI account"
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Verify your SmartHire AI account</title>
</head>
<body style="margin:0;padding:0;background:#070A13;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#070A13;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
             style="background:#0F1320;border:1px solid #1e293b;border-radius:16px;overflow:hidden;max-width:600px;width:100%;">
        <tr><td style="background:linear-gradient(135deg,#06b6d4 0%,#6366f1 100%);padding:32px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:900;">Smart<span style="color:#e0f2fe;">Hire</span> AI</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:2px;">
            AI-Powered Hiring Platform
          </p>
        </td></tr>
        <tr><td style="padding:40px 40px 32px;">
          <h2 style="margin:0 0 12px;color:#f1f5f9;font-size:22px;font-weight:800;">Verify Your Email Address</h2>
          <p style="margin:0 0 8px;color:#94a3b8;font-size:15px;line-height:1.6;">
            Hello <strong style="color:#e2e8f0;">{full_name}</strong>,
          </p>
          <p style="margin:0 0 28px;color:#94a3b8;font-size:15px;line-height:1.6;">
            Welcome to SmartHire AI! Click the button below to verify your email and activate your account.
          </p>
          <table cellpadding="0" cellspacing="0" style="margin:0 auto 32px;">
            <tr><td style="border-radius:12px;background:linear-gradient(135deg,#06b6d4,#6366f1);padding:1px;">
              <a href="{verify_url}"
                 style="display:block;padding:16px 40px;background:linear-gradient(135deg,#06b6d4,#6366f1);border-radius:11px;
                        color:#ffffff;text-decoration:none;font-size:15px;font-weight:800;text-align:center;">
                ✓ Verify My Email Address
              </a>
            </td></tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0"
                 style="background:#1e293b;border:1px solid #334155;border-radius:12px;margin-bottom:28px;">
            <tr><td style="padding:20px 24px;">
              <p style="margin:0 0 8px;color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;">
                Security Notice
              </p>
              <p style="margin:0;color:#94a3b8;font-size:13px;line-height:1.6;">
                This link expires in <strong style="color:#e2e8f0;">24 hours</strong>.
                If you did not create this account, ignore this email.
              </p>
            </td></tr>
          </table>
          <p style="margin:0;color:#64748b;font-size:12px;">Button not working? Paste this link into your browser:</p>
          <p style="margin:6px 0 0;word-break:break-all;">
            <a href="{verify_url}" style="color:#06b6d4;font-size:12px;">{verify_url}</a>
          </p>
        </td></tr>
        <tr><td style="background:#070A13;padding:24px 40px;text-align:center;border-top:1px solid #1e293b;">
          <p style="margin:0 0 4px;color:#475569;font-size:12px;">© {year} SmartHire AI. All rights reserved.</p>
          <p style="margin:0;color:#334155;font-size:11px;">This is an automated message. Do not reply.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return subject, html


def _build_welcome_html(full_name: str, public_id: str, frontend_url: str) -> tuple[str, str]:
    year = datetime.utcnow().year
    subject = "Welcome to SmartHire AI — Your account is active!"
    html = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Welcome to SmartHire AI</title></head>
<body style="margin:0;padding:0;background:#070A13;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#070A13;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
             style="background:#0F1320;border:1px solid #1e293b;border-radius:16px;overflow:hidden;max-width:600px;width:100%;">
        <tr><td style="background:linear-gradient(135deg,#10b981 0%,#06b6d4 100%);padding:32px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:900;">SmartHire AI</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:2px;">
            Account Verified ✓
          </p>
        </td></tr>
        <tr><td style="padding:40px;">
          <h2 style="margin:0 0 16px;color:#f1f5f9;font-size:22px;font-weight:800;">Welcome, {full_name}! 🎉</h2>
          <p style="margin:0 0 20px;color:#94a3b8;font-size:15px;line-height:1.6;">
            Your email has been verified and your SmartHire AI account is now fully active.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0"
                 style="background:#1e293b;border:1px solid #334155;border-radius:12px;margin-bottom:28px;">
            <tr><td style="padding:20px 24px;">
              <p style="margin:0 0 4px;color:#64748b;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;">Your SmartHire ID</p>
              <p style="margin:0;color:#06b6d4;font-size:20px;font-weight:900;letter-spacing:2px;">{public_id}</p>
            </td></tr>
          </table>
          <a href="{frontend_url}/login"
             style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#10b981,#06b6d4);
                    border-radius:10px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:800;">
            Go to Login →
          </a>
        </td></tr>
        <tr><td style="background:#070A13;padding:20px 40px;text-align:center;border-top:1px solid #1e293b;">
          <p style="margin:0;color:#475569;font-size:12px;">© {year} SmartHire AI.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return subject, html


def _build_test_html() -> tuple[str, str]:
    year = datetime.utcnow().year
    subject = "SmartHire AI — SMTP Test Email ✓"
    html = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>SMTP Test</title></head>
<body style="margin:0;padding:0;background:#070A13;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#070A13;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0"
             style="background:#0F1320;border:1px solid #1e293b;border-radius:16px;overflow:hidden;max-width:600px;width:100%;">
        <tr><td style="background:linear-gradient(135deg,#6366f1 0%,#06b6d4 100%);padding:32px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:900;">SmartHire AI</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:2px;">
            SMTP Configuration Test
          </p>
        </td></tr>
        <tr><td style="padding:40px;text-align:center;">
          <div style="display:inline-block;width:64px;height:64px;border-radius:50%;background:#10b981;margin-bottom:20px;line-height:64px;font-size:32px;">✓</div>
          <h2 style="margin:0 0 12px;color:#10b981;font-size:22px;font-weight:800;">SMTP is Working!</h2>
          <p style="margin:0 0 24px;color:#94a3b8;font-size:15px;line-height:1.6;">
            If you received this email, your SMTP configuration is correct and SmartHire AI
            can send emails successfully.
          </p>
          <p style="margin:0;color:#64748b;font-size:12px;">Sent at: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
        </td></tr>
        <tr><td style="background:#070A13;padding:20px 40px;text-align:center;border-top:1px solid #1e293b;">
          <p style="margin:0;color:#475569;font-size:12px;">© {year} SmartHire AI.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return subject, html


# ─────────────────────────────────────────────────────────────
# Public API
# ─────────────────────────────────────────────────────────────

async def send_verification_email(to_email: str, full_name: str, token: str) -> dict:
    """
    Send account verification email.
    Returns {"sent": bool, "error": str|None, "attempts": int}
    NEVER returns success if the email was not delivered.
    """
    cfg = _cfg()
    verify_url = f"{cfg['frontend_url']}/verify-email?token={token}"
    logger.info(f"[EMAIL] Preparing verification email for {to_email}")
    logger.info(f"[EMAIL] Verification URL: {verify_url}")
    subject, html = _build_verification_html(full_name, verify_url)
    return await _send_async(to_email, subject, html)


async def send_welcome_email(to_email: str, full_name: str, public_id: str) -> dict:
    """Send post-verification welcome email."""
    cfg = _cfg()
    logger.info(f"[EMAIL] Preparing welcome email for {to_email}")
    subject, html = _build_welcome_html(full_name, public_id, cfg["frontend_url"])
    return await _send_async(to_email, subject, html)


async def send_test_email(to_email: str) -> dict:
    """Send a test email to verify SMTP works end-to-end."""
    logger.info(f"[EMAIL] Sending test email to {to_email}")
    subject, html = _build_test_html()
    return await _send_async(to_email, subject, html)
