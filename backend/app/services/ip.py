"""Client IP detection and per-IP / per-email / per-user rate limits."""
from __future__ import annotations
import time
from collections import defaultdict
from datetime import datetime, timedelta
from fastapi import Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..models.models import FailedLogin


def get_client_ip(request: Request) -> str:
    """The client IP. Behind a reverse proxy, uvicorn's --proxy-headers and
    --forwarded-allow-ips set it from X-Forwarded-For."""
    return request.client.host if request.client else "unknown"


# Failed logins are stored in the database.
WINDOW_SECONDS = 15 * 60
MAX_ATTEMPTS   = 10


def check_login_attempts(ip: str, db: Session) -> bool:
    """Return True if the IP is allowed to attempt login, False if locked out."""
    cutoff = datetime.utcnow() - timedelta(seconds=WINDOW_SECONDS)
    count = db.query(func.count(FailedLogin.id)).filter(
        FailedLogin.ip == ip,
        FailedLogin.attempted_at > cutoff,
    ).scalar()
    return count < MAX_ATTEMPTS


def record_failed_login(ip: str, db: Session) -> None:
    db.add(FailedLogin(ip=ip))
    db.commit()


# The limits below are in memory and per worker process: a brake, not an
# exact limit.

def _recent(attempts: dict, key, window: int) -> int:
    """How many of key's attempts fall inside the window. Forgets older ones,
    and the key itself once none are left."""
    cutoff = time.time() - window
    recent = [t for t in attempts.get(key, ()) if t > cutoff]
    if recent:
        attempts[key] = recent
    else:
        attempts.pop(key, None)
    return len(recent)


_reset_attempts: dict[str, list[float]] = defaultdict(list)

RESET_WINDOW_SECONDS = 60 * 60
MAX_RESET_ATTEMPTS = 3


def check_reset_rate_limit(email: str) -> bool:
    """Return True if this email is allowed another reset request."""
    return _recent(_reset_attempts, email, RESET_WINDOW_SECONDS) < MAX_RESET_ATTEMPTS


def record_reset_attempt(email: str) -> None:
    _reset_attempts[email].append(time.time())


_signup_attempts: dict[str, list[float]] = defaultdict(list)

# Every new account gets a Pro trial, so signups are the cost-abuse surface.
SIGNUP_WINDOW_SECONDS = 24 * 60 * 60
MAX_SIGNUP_ATTEMPTS = 3


def check_signup_rate_limit(ip: str) -> bool:
    """Return True if this IP is allowed another signup attempt."""
    return _recent(_signup_attempts, ip, SIGNUP_WINDOW_SECONDS) < MAX_SIGNUP_ATTEMPTS


def record_signup_attempt(ip: str) -> None:
    _signup_attempts[ip].append(time.time())


# /api/tone-check is public and calls the model every time.
_tone_check_attempts: dict[str, list[float]] = defaultdict(list)

TONE_CHECK_WINDOW_SECONDS = 60 * 60
MAX_TONE_CHECKS = 20


def check_tone_check_rate_limit(ip: str) -> bool:
    """Return True if this IP may run another tone check this hour."""
    return _recent(_tone_check_attempts, ip, TONE_CHECK_WINDOW_SECONDS) < MAX_TONE_CHECKS


def record_tone_check(ip: str) -> None:
    _tone_check_attempts[ip].append(time.time())


# Adding, editing or deleting a voice sample reruns the model's voice analysis.
_voice_analysis_attempts: dict[int, list[float]] = defaultdict(list)

VOICE_ANALYSIS_WINDOW_SECONDS = 60 * 60
MAX_VOICE_ANALYSES = 30


def check_voice_analysis_rate_limit(user_id: int) -> bool:
    """Return True if this user may run another voice analysis this hour."""
    return _recent(_voice_analysis_attempts, user_id, VOICE_ANALYSIS_WINDOW_SECONDS) < MAX_VOICE_ANALYSES


def record_voice_analysis(user_id: int) -> None:
    _voice_analysis_attempts[user_id].append(time.time())
