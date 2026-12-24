#!/usr/bin/env python3
"""
Weekly digest sender. Run from the repository root:

    backend/.venv/bin/python scripts/send_digest.py

Cron example, every Monday at 9am:
    0 9 * * 1 cd /path/to/toneswap && backend/.venv/bin/python scripts/send_digest.py >> /var/log/toneswap-digest.log 2>&1

Sends only to subscribed users with at least one rewrite in the past 7 days.
"""
from __future__ import annotations
import os
import sys
from datetime import datetime, timedelta
from collections import Counter

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(SCRIPTS_DIR, "..", "backend")

# Run from backend/ so pydantic-settings finds the .env file.
os.chdir(BACKEND_DIR)
sys.path.insert(0, BACKEND_DIR)

from app.config import get_settings  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.models.models import User, Rewrite, VoiceSample  # noqa: E402
from app.services import email as email_service  # noqa: E402


def run() -> None:
    settings = get_settings()
    # Unsubscribe links are signed with JWT_SECRET, so it must match the server's.
    if not settings.resend_api_key or not settings.jwt_secret:
        sys.exit("[digest] RESEND_API_KEY and JWT_SECRET must be set. Nothing sent.")
    db = SessionLocal()
    now = datetime.utcnow()
    week_ago       = now - timedelta(days=7)
    two_weeks_ago  = now - timedelta(days=14)

    try:
        users = db.query(User).filter(User.digest_unsubscribed == False).all()  # noqa: E712
    except Exception as exc:
        print(f"[digest] DB query failed: {exc}")
        db.close()
        sys.exit(1)

    sent = 0
    skipped = 0
    errors = 0

    for user in users:
        try:
            rewrites = (
                db.query(Rewrite)
                .filter(Rewrite.user_id == user.id, Rewrite.created_at >= week_ago)
                .all()
            )

            if not rewrites:
                skipped += 1
                continue

            prev_rewrites = (
                db.query(Rewrite)
                .filter(
                    Rewrite.user_id == user.id,
                    Rewrite.created_at >= two_weeks_ago,
                    Rewrite.created_at < week_ago,
                )
                .count()
            )

            scored = [r.voice_score for r in rewrites if r.voice_score is not None]
            avg_voice_score = round(sum(scored) / len(scored)) if scored else None

            tone_counts = Counter(r.tone for r in rewrites)
            top_tone = tone_counts.most_common(1)[0][0]
            active_days = len({r.created_at.date() for r in rewrites})
            sample_count = (
                db.query(VoiceSample)
                .filter(VoiceSample.user_id == user.id)
                .count()
            )

            stats = {
                "rewrites": len(rewrites),
                "prev_rewrites": prev_rewrites,
                "top_tone": top_tone,
                "active_days": active_days,
                "sample_count": sample_count,
                "avg_voice_score": avg_voice_score,
            }

            email_service.send_weekly_digest_email(user.email, user.id, stats)
            sent += 1
            score_str = f", {avg_voice_score}% match" if avg_voice_score else ""
            print(f"[digest] Sent to user {user.id} ({len(rewrites)} rewrites, {active_days}d active{score_str})")

        except Exception as exc:
            errors += 1
            print(f"[digest] Error for user {user.id}: {exc}")

    db.close()
    print(
        f"\n[digest] Done. Sent: {sent} | Skipped (no activity): {skipped} | Errors: {errors}"
    )


if __name__ == "__main__":
    run()
