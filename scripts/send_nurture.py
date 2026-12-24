#!/usr/bin/env python3
"""
Daily nurture email sender. Run from the repository root:

    backend/.venv/bin/python scripts/send_nurture.py

Cron example, every day at 10am:
    0 10 * * * cd /path/to/toneswap && backend/.venv/bin/python scripts/send_nurture.py >> /var/log/toneswap-nurture.log 2>&1

In priority order:

1. Trial emails: "ends tomorrow" on the last day of the trial, then "has ended".
2. One-shot sequence keyed off signup date and activity:
     Stage 0 -> Day 3:  Voice sample nudge (if not onboarded), then stage 2
     Stage 2 -> Day 14: First re-engagement (if inactive 7+ days)
     Stage 3 -> Day 30: Pro upgrade pitch (if free user with activity)
     Stage 4 -> Complete
3. Re-engagement every 21 days while the user is dormant, whatever their stage.

Skips unsubscribed users. A user receives at most one email per run.
"""
from __future__ import annotations
import os
import sys
from datetime import datetime, timedelta

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(SCRIPTS_DIR, "..", "backend")

# Run from backend/ so pydantic-settings finds the .env file.
os.chdir(BACKEND_DIR)
sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import func  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.db.database import SessionLocal  # noqa: E402
from app.models.models import User, Rewrite, VoiceSample  # noqa: E402
from app.services import email as email_service  # noqa: E402
from app.services import analytics  # noqa: E402
from app.services.plan import is_subscribed  # noqa: E402


REENGAGEMENT_REFIRE_DAYS = 21
DORMANT_THRESHOLD_DAYS = 14


def run() -> None:
    settings = get_settings()
    # Unsubscribe links are signed with JWT_SECRET, so it must match the server's.
    # Without email, stages would advance for emails never sent.
    if not settings.resend_api_key or not settings.jwt_secret:
        sys.exit("[nurture] RESEND_API_KEY and JWT_SECRET must be set. Nothing sent.")
    db = SessionLocal()
    now = datetime.utcnow()

    try:
        users = (
            db.query(User)
            .filter(User.digest_unsubscribed == False)  # noqa: E712
            .all()
        )
    except Exception as exc:
        print(f"[nurture] DB query failed: {exc}")
        db.close()
        sys.exit(1)

    sent = 0
    skipped = 0
    errors = 0

    for user in users:
        try:
            days = (now - user.created_at).days
            email_sent_this_iter = False

            # Trial emails take this run's one email.
            if user.trial_ends_at is not None and (user.trial_emails_sent or 0) < 2:
                if is_subscribed(user):
                    user.trial_emails_sent = 2
                else:
                    left = user.trial_ends_at - now
                    stats = None
                    # The run is daily, so exactly one run falls in the trial's last day.
                    if left.total_seconds() <= 0 or (left <= timedelta(days=1) and (user.trial_emails_sent or 0) < 1):
                        stats = {
                            "total_rewrites": db.query(Rewrite).filter(Rewrite.user_id == user.id).count(),
                            "voice_samples": db.query(VoiceSample).filter(VoiceSample.user_id == user.id).count(),
                        }
                    if left.total_seconds() <= 0:
                        email_service.send_trial_ended_email(user.email, user.id, stats)
                        analytics.capture(user.id, "trial_ended", stats)
                        user.trial_emails_sent = 2
                        sent += 1
                        email_sent_this_iter = True
                        print(f"[nurture] Sent trial ended to user {user.id}")
                    elif stats is not None:
                        email_service.send_trial_ending_email(user.email, user.id, stats)
                        user.trial_emails_sent = 1
                        sent += 1
                        email_sent_this_iter = True
                        print(f"[nurture] Sent trial ending to user {user.id}")
                if email_sent_this_iter:
                    db.commit()
                    continue

            if user.nurture_stage == 0 and days >= 3:
                if not user.voice_onboarding_completed:
                    email_service.send_nurture_voice_nudge(user.email, user.id)
                    sent += 1
                    email_sent_this_iter = True
                    print(f"[nurture] Sent voice nudge to user {user.id} (day {days})")
                else:
                    skipped += 1
                user.nurture_stage = 2

            elif user.nurture_stage == 2 and days >= 14:
                last_rewrite = (
                    db.query(func.max(Rewrite.created_at))
                    .filter(Rewrite.user_id == user.id)
                    .scalar()
                )
                inactive = last_rewrite is None or (now - last_rewrite).days > 7
                if inactive:
                    email_service.send_nurture_reengagement(user.email, user.id)
                    # Seeds the cooldown for the recurring re-engagement below.
                    user.last_reengagement_sent_at = now
                    sent += 1
                    email_sent_this_iter = True
                    print(f"[nurture] Sent re-engagement to user {user.id} (day {days})")
                else:
                    skipped += 1
                user.nurture_stage = 3

            elif user.nurture_stage == 3 and days >= 30:
                if not is_subscribed(user):
                    total_rewrites = db.query(Rewrite).filter(Rewrite.user_id == user.id).count()
                    if total_rewrites > 0:
                        sample_count = db.query(VoiceSample).filter(VoiceSample.user_id == user.id).count()
                        stats = {
                            "total_rewrites": total_rewrites,
                            "voice_samples": sample_count,
                        }
                        email_service.send_nurture_pro_pitch(user.email, user.id, stats)
                        sent += 1
                        email_sent_this_iter = True
                        print(f"[nurture] Sent pro pitch to user {user.id} (day {days})")
                    else:
                        skipped += 1
                else:
                    skipped += 1
                user.nurture_stage = 4

            # Recurring re-engagement, independent of nurture_stage.
            if not email_sent_this_iter and days >= DORMANT_THRESHOLD_DAYS:
                cooldown_ok = (
                    user.last_reengagement_sent_at is None
                    or (now - user.last_reengagement_sent_at).days >= REENGAGEMENT_REFIRE_DAYS
                )
                if cooldown_ok:
                    last_rewrite = (
                        db.query(func.max(Rewrite.created_at))
                        .filter(Rewrite.user_id == user.id)
                        .scalar()
                    )
                    dormant = (
                        last_rewrite is None
                        or (now - last_rewrite).days >= DORMANT_THRESHOLD_DAYS
                    )
                    if dormant:
                        email_service.send_nurture_reengagement(user.email, user.id)
                        user.last_reengagement_sent_at = now
                        sent += 1
                        email_sent_this_iter = True
                        print(f"[nurture] Sent recurring re-engagement to user {user.id} (day {days})")

            db.commit()

        except Exception as exc:
            db.rollback()
            errors += 1
            print(f"[nurture] Error for user {user.id}: {exc}")
            # Past the email quota every later send fails too; the rest go next run.
            if "quota" in str(exc).lower():
                print("[nurture] Email quota reached, stopping this run. The rest go out on the next run.")
                break

    db.close()
    analytics.flush()
    print(
        f"\n[nurture] Done. Sent: {sent} | Skipped: {skipped} | Errors: {errors}"
    )


if __name__ == "__main__":
    run()
