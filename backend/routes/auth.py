"""
UrDoc — Authentication Routes
Handles OTP-based login (email or phone).

Flow:
  POST /api/auth/send-otp   { "contact": "user@email.com" or "+91XXXXXXXXXX" }
  POST /api/auth/verify-otp { "contact": "...", "otp": "123456" }
  POST /api/auth/logout
  GET  /api/auth/me
"""

import random
import string
import smtplib
import os
from datetime import datetime, timedelta
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

from fastapi import APIRouter, HTTPException, Response, Cookie
from pydantic import BaseModel

router = APIRouter()

# ─── In-memory OTP store (use Redis in production) ────────────────────────────
# { contact: { otp, expires_at, attempts } }
_otp_store: dict = {}

# ─── In-memory session store ──────────────────────────────────────────────────
# { session_token: { contact, created_at } }
_sessions: dict = {}

OTP_EXPIRY_MINUTES = 10
MAX_ATTEMPTS       = 5


class SendOTPRequest(BaseModel):
    contact: str   # email or phone number


class VerifyOTPRequest(BaseModel):
    contact: str
    otp: str


# ─── Helpers ──────────────────────────────────────────────────────────────────
def _generate_otp(length: int = 6) -> str:
    return "".join(random.choices(string.digits, k=length))


def _generate_token(length: int = 32) -> str:
    return "".join(random.choices(string.ascii_letters + string.digits, k=length))


def _is_email(contact: str) -> bool:
    return "@" in contact


def _send_email_otp(to_email: str, otp: str):
    """Send OTP via SMTP. Reads config from .env"""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", 587))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_pass = os.getenv("SMTP_PASS", "")

    if not smtp_user:
        # No SMTP configured — print to console for development
        print(f"\n{'='*40}")
        print(f"  [DEV] OTP for {to_email}: {otp}")
        print(f"  Expires in {OTP_EXPIRY_MINUTES} minutes")
        print(f"{'='*40}\n")
        return

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"Your UrDoc OTP: {otp}"
    msg["From"]    = smtp_user
    msg["To"]      = to_email

    html = f"""
    <html><body style="font-family:sans-serif;background:#050911;color:#EEF4FF;padding:40px">
      <div style="max-width:480px;margin:0 auto;background:#0A1020;border-radius:16px;
                  padding:32px;border:1px solid rgba(0,212,255,0.2)">
        <h2 style="color:#00D4FF;margin:0 0 8px">UrDoc Verification</h2>
        <p style="color:#8DA5C0;margin:0 0 24px">Your one-time password</p>
        <div style="background:#050911;border-radius:12px;padding:24px;text-align:center;
                    border:1px solid rgba(0,212,255,0.15);letter-spacing:12px;
                    font-size:36px;font-weight:800;color:#00D4FF">{otp}</div>
        <p style="color:#4A6080;margin:20px 0 0;font-size:13px">
          Valid for {OTP_EXPIRY_MINUTES} minutes. Do not share this code.
        </p>
      </div>
    </body></html>
    """
    msg.attach(MIMEText(html, "html"))

    with smtplib.SMTP(smtp_host, smtp_port) as server:
        server.starttls()
        server.login(smtp_user, smtp_pass)
        server.sendmail(smtp_user, to_email, msg.as_string())


def _send_sms_otp(phone: str, otp: str):
    """Send OTP via SMS (Twilio or print to console)."""
    account_sid = os.getenv("TWILIO_SID", "")
    auth_token  = os.getenv("TWILIO_TOKEN", "")
    from_number = os.getenv("TWILIO_FROM", "")

    if not account_sid:
        print(f"\n{'-'*40}")
        print(f"  [DEV] OTP for {phone}: {otp}")
        print(f"  Expires in {OTP_EXPIRY_MINUTES} minutes")
        print(f"{'-'*40}\n")
        return

    try:
        from twilio.rest import Client
        client = Client(account_sid, auth_token)
        client.messages.create(
            body=f"Your UrDoc OTP is {otp}. Valid for {OTP_EXPIRY_MINUTES} minutes.",
            from_=from_number,
            to=phone,
        )
    except Exception as e:
        print(f"[Auth] SMS failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to send SMS OTP")


# ─── Routes ───────────────────────────────────────────────────────────────────
@router.post("/auth/send-otp")
async def send_otp(req: SendOTPRequest):
    contact = req.contact.strip()

    if not contact:
        raise HTTPException(status_code=400, detail="Contact is required")

    otp = _generate_otp()
    _otp_store[contact] = {
        "otp":        otp,
        "expires_at": datetime.utcnow() + timedelta(minutes=OTP_EXPIRY_MINUTES),
        "attempts":   0,
    }

    if _is_email(contact):
        _send_email_otp(contact, otp)
        masked = contact[:2] + "***@" + contact.split("@")[1]
    else:
        _send_sms_otp(contact, otp)
        masked = contact[:-4] + "XXXX"

    return {
        "success": True,
        "message": f"OTP sent to {masked}",
        "expires_in_minutes": OTP_EXPIRY_MINUTES,
    }


@router.post("/auth/verify-otp")
async def verify_otp(req: VerifyOTPRequest, response: Response):
    contact = req.contact.strip()
    otp     = req.otp.strip()

    record = _otp_store.get(contact)
    if not record:
        raise HTTPException(status_code=400, detail="OTP not found. Please request a new one.")

    if datetime.utcnow() > record["expires_at"]:
        del _otp_store[contact]
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new one.")

    record["attempts"] += 1
    if record["attempts"] > MAX_ATTEMPTS:
        del _otp_store[contact]
        raise HTTPException(status_code=429, detail="Too many attempts. Please request a new OTP.")

    if record["otp"] != otp:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid OTP. {MAX_ATTEMPTS - record['attempts']} attempts remaining."
        )

    # OTP correct — create session
    del _otp_store[contact]
    token = _generate_token()
    _sessions[token] = {
        "contact":    contact,
        "created_at": datetime.utcnow().isoformat(),
    }

    # Set session cookie
    response.set_cookie(
        key="urdoc_session",
        value=token,
        httponly=True,
        max_age=86400 * 7,   # 7 days
        samesite="lax",
    )

    return {
        "success": True,
        "message": "Login successful",
        "token":   token,
        "contact": contact,
    }


@router.get("/auth/me")
async def get_me(urdoc_session: Optional[str] = Cookie(None)):
    if not urdoc_session or urdoc_session not in _sessions:
        raise HTTPException(status_code=401, detail="Not authenticated")
    session = _sessions[urdoc_session]
    return {"contact": session["contact"], "authenticated": True}


@router.post("/auth/logout")
async def logout(response: Response, urdoc_session: Optional[str] = Cookie(None)):
    if urdoc_session and urdoc_session in _sessions:
        del _sessions[urdoc_session]
    response.delete_cookie("urdoc_session")
    return {"success": True, "message": "Logged out"}
