from __future__ import annotations
import hmac
import secrets
import logging
from datetime import datetime, timedelta, timezone

logger = logging.getLogger(__name__)

def _utcnow() -> datetime:
    """Return current UTC time as a naive datetime (consistent with DB storage)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from google.oauth2 import id_token as google_id_token  # type: ignore
from google.auth.transport import requests as google_requests  # type: ignore
from ..db.database import get_db
from ..models.models import User, DailyUsage, Rewrite, VoiceProfile, VoiceSample
from ..services.auth import hash_password, verify_password, create_token, require_user, end_other_sessions
from ..services.ip import get_client_ip, check_login_attempts, record_failed_login, check_reset_rate_limit, record_reset_attempt, check_signup_rate_limit, record_signup_attempt
from ..services import email as email_service
from ..services import analytics
from ..services.plan import start_trial, has_pro_access, on_trial
from ..config import get_settings
from ..services.pages import message_page

settings = get_settings()

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_payload(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "voice_onboarding_completed": user.voice_onboarding_completed,
        "subscription_status": user.subscription_status,
        "subscription_period_end": user.subscription_period_end.isoformat() if user.subscription_period_end else None,
        # The frontend reads is_pro so plan rules live only in services/plan.py.
        "is_pro": has_pro_access(user),
        "on_trial": on_trial(user),
        "trial_ends_at": user.trial_ends_at.isoformat() if user.trial_ends_at else None,
        # NULL means on.
        "voice_learning_enabled": user.voice_learning_enabled is not False,
    }


def _capture_trial_started(user: User, method: str) -> None:
    analytics.capture(user.id, "trial_started", {
        "method": method,
        "trial_ends_at": user.trial_ends_at.isoformat(),
        "$set": {"trial_ends_at": user.trial_ends_at.isoformat()},
    })


class PreferencesRequest(BaseModel):
    voice_learning_enabled: bool


class SignupRequest(BaseModel):
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthRequest(BaseModel):
    id_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    password: str


class AuthResponse(BaseModel):
    token: str
    user: dict
    # True only when this request created an account (/google serves signup and login).
    is_new: bool = False


def _is_blocked_email(email: str) -> bool:
    """True when the address is on a domain in BLOCKED_EMAIL_DOMAINS, or below one."""
    domain = email.rsplit("@", 1)[-1].strip().lower()
    blocked = {d.strip().lower() for d in settings.blocked_email_domains.split(",")}
    return any(domain == d or domain.endswith("." + d) for d in blocked if d)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _find_by_email(db: Session, email: str) -> User | None:
    """Case-insensitive, so accounts stored before emails were lowercased still match."""
    return db.query(User).filter(func.lower(User.email) == _normalize_email(email)).first()


def _add_new_user(db: Session, user: User, taken_detail: str) -> None:
    """Commit a new account. A concurrent signup with the same email or Google
    account gets 409, like the checked duplicate case."""
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=taken_detail)
    db.refresh(user)


EMAIL_TAKEN = "Email already registered"
PASSWORD_ACCOUNT_EXISTS = "An account with this email already exists. Please sign in with your email and password instead."


@router.post("/signup", response_model=AuthResponse)
def signup(body: SignupRequest, request: Request, db: Session = Depends(get_db)):
    ip = get_client_ip(request)
    if not check_signup_rate_limit(ip):
        raise HTTPException(status_code=429, detail="Too many signup attempts. Please try again later.")
    if _is_blocked_email(body.email):
        raise HTTPException(status_code=400, detail="This email address is not accepted")
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if len(body.password) > 128:
        raise HTTPException(status_code=400, detail="Password must be 128 characters or fewer")
    if _find_by_email(db, body.email):
        raise HTTPException(status_code=409, detail=EMAIL_TAKEN)
    user = User(email=_normalize_email(body.email), password_hash=hash_password(body.password))
    start_trial(user)
    _add_new_user(db, user, EMAIL_TAKEN)
    _capture_trial_started(user, "email")
    record_signup_attempt(ip)
    try:
        email_service.send_welcome_email(user.email)
    except Exception:
        pass
    token = create_token(user)
    return AuthResponse(
        token=token,
        user=_user_payload(user),
        is_new=True,
    )


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = get_client_ip(request)

    if not check_login_attempts(ip, db):
        raise HTTPException(
            status_code=429,
            detail="Too many failed login attempts. Please try again in 15 minutes.",
        )

    user = _find_by_email(db, body.email)
    if not user or not user.password_hash or not verify_password(body.password, user.password_hash):
        record_failed_login(ip, db)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_token(user)
    return AuthResponse(
        token=token,
        user=_user_payload(user),
    )


@router.post("/google", response_model=AuthResponse)
def google_auth(body: GoogleAuthRequest, request: Request, db: Session = Depends(get_db)):
    if not settings.google_client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured")
    try:
        idinfo = google_id_token.verify_oauth2_token(
            body.id_token,
            google_requests.Request(),
            settings.google_client_id,
        )
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid Google token")

    google_id = idinfo["sub"]
    email = _normalize_email(idinfo.get("email", ""))
    if not email:
        raise HTTPException(status_code=400, detail="Google account has no email")
    if idinfo.get("email_verified") is not True:
        raise HTTPException(status_code=400, detail="Verify your Google email address first")
    if _is_blocked_email(email):
        raise HTTPException(status_code=400, detail="This email address is not accepted")

    # Only the last path (no google_id or email match) is a real signup.
    is_new = False

    user = db.query(User).filter(User.google_id == google_id).first()
    if not user:
        user = _find_by_email(db, email)
        if user:
            # Never auto-link a password account: that would allow a takeover.
            if user.password_hash:
                raise HTTPException(status_code=409, detail=PASSWORD_ACCOUNT_EXISTS)
            user.google_id = google_id
            db.commit()
            db.refresh(user)
        else:
            # New accounts get a Pro trial, so Google signups share the signup limit.
            ip = get_client_ip(request)
            if not check_signup_rate_limit(ip):
                raise HTTPException(status_code=429, detail="Too many new accounts from this network today. Please try again tomorrow.")
            record_signup_attempt(ip)
            user = User(email=email, password_hash="", google_id=google_id)
            start_trial(user)
            _add_new_user(db, user, "This account already exists. Please sign in again.")
            _capture_trial_started(user, "google")
            is_new = True
            try:
                email_service.send_welcome_email(user.email)
            except Exception:
                pass

    token = create_token(user)
    return AuthResponse(
        token=token,
        user=_user_payload(user),
        is_new=is_new,
    )


@router.get("/me")
def me(user: User = Depends(require_user)):
    return _user_payload(user)


@router.patch("/preferences")
def update_preferences(body: PreferencesRequest, db: Session = Depends(get_db), user: User = Depends(require_user)):
    user.voice_learning_enabled = body.voice_learning_enabled
    db.commit()
    return _user_payload(user)


@router.post("/forgot-password", status_code=204)
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = _normalize_email(body.email)
    if not check_reset_rate_limit(email):
        return Response(status_code=204)  # Do not reveal the rate limit.
    record_reset_attempt(email)

    user = _find_by_email(db, email)
    # Always 204, so the response does not reveal which emails exist.
    if user and user.password_hash:
        token = secrets.token_urlsafe(32)
        user.reset_token = token
        user.reset_token_expires_at = _utcnow() + timedelta(hours=1)
        db.commit()
        try:
            email_service.send_password_reset_email(user.email, token)
        except Exception as exc:
            logger.error("Failed to send password reset email: %s", exc, exc_info=True)
    return Response(status_code=204)


@router.post("/reset-password", status_code=204)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if len(body.password) > 128:
        raise HTTPException(status_code=400, detail="Password must be 128 characters or fewer")
    user = db.query(User).filter(User.reset_token == body.token).first()
    if not user or not user.reset_token_expires_at or user.reset_token_expires_at < _utcnow():
        raise HTTPException(status_code=400, detail="This reset link is invalid or has expired.")
    user.password_hash = hash_password(body.password)
    user.reset_token = None
    user.reset_token_expires_at = None
    # A reset often follows a suspected compromise: sign out every device.
    end_other_sessions(user)
    db.commit()
    return Response(status_code=204)


@router.post("/logout-all", response_model=AuthResponse)
def logout_all(db: Session = Depends(get_db), user: User = Depends(require_user)):
    """Sign out every other device. Returns a fresh token for this one."""
    end_other_sessions(user)
    db.commit()
    db.refresh(user)
    return AuthResponse(token=create_token(user), user=_user_payload(user))


class ChangeEmailRequest(BaseModel):
    new_email: EmailStr
    password: str


@router.post("/change-email")
def change_email(
    body: ChangeEmailRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Request an email change; the email updates only once the new address confirms."""
    # Google-only accounts have no password.
    if not user.password_hash or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect password")

    new_email = _normalize_email(body.new_email)
    if new_email == _normalize_email(user.email):
        raise HTTPException(status_code=400, detail="New email is the same as your current email")

    if _find_by_email(db, new_email):
        raise HTTPException(status_code=409, detail="This email is already registered to another account")

    token = secrets.token_urlsafe(32)
    user.pending_email = new_email
    user.email_change_token = token
    user.email_change_token_expires_at = _utcnow() + timedelta(hours=1)
    db.commit()

    try:
        email_service.send_email_change_confirmation(new_email, token)
    except Exception as exc:
        logger.error("Failed to send email change confirmation: %s", exc, exc_info=True)
        raise HTTPException(status_code=500, detail="Could not send confirmation email. Please try again.")

    return {"message": f"Confirmation email sent to {new_email}. Click the link to complete the change."}


@router.get("/confirm-email-change")
def confirm_email_change(
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    """Confirm an email change from the link sent to the new address."""
    user = db.query(User).filter(User.email_change_token == token).first()
    if not user or not user.email_change_token_expires_at or user.email_change_token_expires_at < _utcnow():
        return HTMLResponse(
            content=message_page("Link expired", "This link has expired",
                                 "Email change links work for a limited time. Request a new one in Settings.",
                                 "Go to Settings", f"{settings.site_url}/settings"),
            status_code=400,
        )

    # The address may have been claimed since the request.
    existing = db.query(User).filter(func.lower(User.email) == user.pending_email, User.id != user.id).first()
    if existing:
        return HTMLResponse(
            content=message_page("Email taken", "That email belongs to another account",
                                 "Your email was not changed. Try a different address in Settings.",
                                 "Go to Settings", f"{settings.site_url}/settings"),
            status_code=409,
        )

    user.email = user.pending_email
    user.pending_email = None
    user.email_change_token = None
    user.email_change_token_expires_at = None
    end_other_sessions(user)
    db.commit()

    return HTMLResponse(
        content=message_page("Email updated", "Your email is updated",
                             "For your security, other devices were signed out. Sign in with your new email.",
                             "Sign in", f"{settings.site_url}/auth"),
        status_code=200,
    )


@router.delete("/account", status_code=204)
def delete_account(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Permanently delete the authenticated user's account and all associated data."""
    if user.subscription_id:
        try:
            import stripe
            stripe.api_key = settings.stripe_secret_key
            stripe.Subscription.cancel(user.subscription_id)
        except Exception as exc:
            logger.warning("Failed to cancel Stripe subscription %s: %s", user.subscription_id, exc)

    # Order matters for foreign keys.
    db.query(VoiceSample).filter(VoiceSample.user_id == user.id).delete()
    db.query(VoiceProfile).filter(VoiceProfile.user_id == user.id).delete()
    db.query(Rewrite).filter(Rewrite.user_id == user.id).delete()
    db.query(DailyUsage).filter(DailyUsage.user_id == user.id).delete()
    db.delete(user)
    db.commit()
    return Response(status_code=204)


@router.get("/unsubscribe-digest", response_class=HTMLResponse, include_in_schema=False)
def unsubscribe_digest(
    uid: int = Query(...),
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    """One-click digest unsubscribe. No auth required: validated by HMAC token."""
    user = db.query(User).filter(User.id == uid).first()
    if not user or not hmac.compare_digest(email_service.make_unsubscribe_token(user.id, user.email).encode(), token.encode()):
        return HTMLResponse(content=_unsub_html("Invalid or expired link.", success=False), status_code=400)
    if not user.digest_unsubscribed:
        user.digest_unsubscribed = True
        db.commit()
    return HTMLResponse(content=_unsub_html(user.email, success=True))


def _unsub_html(email_or_msg: str, success: bool) -> str:
    if success:
        return message_page("Unsubscribed", "You are unsubscribed",
                            f"{email_or_msg} will no longer get these emails from ToneSwap.",
                            "Go to ToneSwap", settings.site_url)
    return message_page("Link not valid", "This link is not valid",
                        "It may be incomplete or old. Open the latest email and use its unsubscribe link.",
                        "Go to ToneSwap", settings.site_url)
