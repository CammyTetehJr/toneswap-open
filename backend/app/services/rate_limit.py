from __future__ import annotations
from datetime import date, datetime, timezone
from typing import Optional
from sqlalchemy import update
from sqlalchemy.orm import Session
from ..models.models import DailyUsage, User
from ..config import get_settings
from .plan import has_pro_access, is_subscribed, on_trial

settings = get_settings()


def utc_today() -> date:
    """The day daily limits count against. UTC, like every stored timestamp."""
    return datetime.now(timezone.utc).date()


def _rewrite_limit(user: User) -> int:
    if is_subscribed(user):
        return settings.pro_daily_limit
    if on_trial(user):
        return settings.trial_daily_limit
    return settings.free_daily_limit


def _get_or_create_usage(db: Session, user_id: Optional[int], ip: Optional[str]) -> DailyUsage:
    today = utc_today()
    query = db.query(DailyUsage).filter(DailyUsage.date == today)
    if user_id is not None:
        query = query.filter(DailyUsage.user_id == user_id)
    else:
        query = query.filter(DailyUsage.ip == ip)
    usage = query.first()
    if not usage:
        usage = DailyUsage(user_id=user_id, ip=ip, date=today, count=0)
        db.add(usage)
        db.flush()
    return usage


def check_and_consume(db: Session, user: Optional[User], ip: str) -> dict:
    """Spend one of today's rewrites. Guests count per IP, users per account."""
    if user is None:
        usage = _get_or_create_usage(db, None, ip)
        limit, refused = settings.guest_daily_limit, "guest_limit"
    else:
        usage = _get_or_create_usage(db, user.id, None)
        limit, refused = _rewrite_limit(user), "daily_limit"
    # Conditional UPDATE so two concurrent requests cannot both pass the limit.
    result = db.execute(
        update(DailyUsage)
        .where(DailyUsage.id == usage.id, DailyUsage.count < limit)
        .values(count=DailyUsage.count + 1)
    )
    db.commit()
    if result.rowcount == 0:
        return {"allowed": False, "reason": refused, "daily_remaining": 0}
    db.refresh(usage)
    return {"allowed": True, "reason": "", "daily_remaining": max(0, limit - usage.count)}


def refund_rewrite(db: Session, user: Optional[User], ip: str) -> None:
    """Give back the rewrite check_and_consume took when nothing was delivered."""
    q = update(DailyUsage).where(DailyUsage.date == utc_today(), DailyUsage.count > 0)
    q = q.where(DailyUsage.user_id == user.id) if user is not None else q.where(DailyUsage.ip == ip, DailyUsage.user_id.is_(None))
    db.execute(q.values(count=DailyUsage.count - 1))
    db.commit()


def get_balance(db: Session, user: Optional[User], ip: str) -> dict:
    today = utc_today()
    if user is None:
        usage = db.query(DailyUsage).filter(DailyUsage.ip == ip, DailyUsage.date == today).first()
        used = usage.count if usage else 0
        return {"daily_remaining": max(0, settings.guest_daily_limit - used), "daily_limit": settings.guest_daily_limit}

    usage = db.query(DailyUsage).filter(DailyUsage.user_id == user.id, DailyUsage.date == today).first()
    used = usage.count if usage else 0
    limit = _rewrite_limit(user)
    return {"daily_remaining": max(0, limit - used), "daily_limit": limit, "is_pro": has_pro_access(user)}
