from __future__ import annotations
from typing import Optional, List
import secrets
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session
from datetime import datetime
from ..db.database import get_db
from ..models.models import Rewrite, User, VoiceSample
from ..services.auth import require_user
from ..services.voice_training import recompute_profile_async
from ..services.plan import has_pro_access

router = APIRouter(prefix="/api/history", tags=["history"])


class RewriteOut(BaseModel):
    id: int
    original_text: str
    rewritten_text: str
    tone: str
    word_count: int
    saved_as_style: bool
    share_token: Optional[str] = None
    voice_score: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SharedRewriteOut(BaseModel):
    original_text: str
    rewritten_text: str
    tone: str
    word_count: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


FREE_HISTORY_LIMIT = 5


@router.get("", response_model=List[RewriteOut])
def list_history(
    tone: Optional[str] = Query(default=None),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    q = db.query(Rewrite).filter(Rewrite.user_id == user.id)
    if tone:
        q = q.filter(Rewrite.tone == tone)
    q = q.order_by(Rewrite.created_at.desc())
    is_pro = has_pro_access(user)
    if not is_pro:
        q = q.limit(FREE_HISTORY_LIMIT)
    else:
        q = q.offset(offset).limit(limit)
    return q.all()


@router.patch("/{rewrite_id}/save-style", response_model=RewriteOut)
def toggle_save_style(
    rewrite_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Toggle "Sounds like me" on a rewrite.

    A saved rewrite becomes an approved example for later prompts in the same
    tone. It is never stored as a voice sample, so the fingerprint does not
    learn the model's writing. Toggling off removes any sample linked to it.
    """
    rewrite = db.query(Rewrite).filter(
        Rewrite.id == rewrite_id,
        Rewrite.user_id == user.id,
    ).first()
    if not rewrite:
        raise HTTPException(status_code=404, detail="Rewrite not found")

    new_state = not rewrite.saved_as_style
    rewrite.saved_as_style = new_state
    db.commit()

    if not new_state:
        existing = (
            db.query(VoiceSample)
            .filter(
                VoiceSample.user_id == user.id,
                VoiceSample.source_rewrite_id == rewrite.id,
            )
            .first()
        )
        if existing:
            profile_id = existing.profile_id
            db.delete(existing)
            db.commit()
            if profile_id is not None:
                background_tasks.add_task(recompute_profile_async, profile_id)

    db.refresh(rewrite)
    return rewrite


@router.patch("/{rewrite_id}/share", response_model=RewriteOut)
def toggle_share(
    rewrite_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    rewrite = db.query(Rewrite).filter(
        Rewrite.id == rewrite_id,
        Rewrite.user_id == user.id,
    ).first()
    if not rewrite:
        raise HTTPException(status_code=404, detail="Rewrite not found")
    if rewrite.share_token:
        rewrite.share_token = None
    else:
        rewrite.share_token = secrets.token_urlsafe(16)
    db.commit()
    db.refresh(rewrite)
    return rewrite


@router.get("/shared/{share_token}", response_model=SharedRewriteOut)
def get_shared_rewrite(share_token: str, db: Session = Depends(get_db)):
    rewrite = db.query(Rewrite).filter(Rewrite.share_token == share_token).first()
    if not rewrite:
        raise HTTPException(status_code=404, detail="Shared rewrite not found")
    return rewrite


@router.delete("/{rewrite_id}", status_code=204)
def delete_rewrite(
    rewrite_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    rewrite = db.query(Rewrite).filter(
        Rewrite.id == rewrite_id,
        Rewrite.user_id == user.id,
    ).first()
    if not rewrite:
        raise HTTPException(status_code=404, detail="Rewrite not found")
    db.delete(rewrite)
    db.commit()
