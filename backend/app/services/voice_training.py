from __future__ import annotations

from ..db.database import SessionLocal
from ..models.models import VoiceProfile
from ..routes.voice import _recompute_profile


def recompute_profile_async(profile_id: int) -> None:
    """BackgroundTask-safe profile recompute.

    Opens its own session because the request session is closed once the
    response is sent. Failures are swallowed: voice training is best-effort.
    """
    db = SessionLocal()
    try:
        profile = db.query(VoiceProfile).filter(VoiceProfile.id == profile_id).first()
        if not profile:
            return
        _recompute_profile(db, profile)
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
    finally:
        db.close()
