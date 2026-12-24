from __future__ import annotations
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..db.database import get_db
from ..models.models import User, Rewrite, DailyUsage

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("")
def public_stats(db: Session = Depends(get_db)):
    users = db.query(func.count(User.id)).scalar() or 0
    auth_rewrites = db.query(func.count(Rewrite.id)).scalar() or 0
    guest_rewrites = db.query(func.coalesce(func.sum(DailyUsage.count), 0)).filter(DailyUsage.user_id == None).scalar() or 0  # noqa: E711
    return {"users": users, "rewrites": auth_rewrites + guest_rewrites}
