"""Plan checks in one place: subscription and free trial.

Routes call these helpers instead of reading the columns themselves, so a
trial user is never Pro on one surface and Free on another.
"""
from __future__ import annotations
from datetime import datetime, timedelta
from typing import Optional

TRIAL_DAYS = 14

# Stripe statuses that keep Pro. During past_due Stripe is still retrying the card.
SUBSCRIBED_STATUSES = ("active", "trialing", "past_due")


def start_trial(user, now: Optional[datetime] = None) -> None:
    """Give a brand-new account its Pro trial. Call once, at signup."""
    user.trial_ends_at = (now or datetime.utcnow()) + timedelta(days=TRIAL_DAYS)


def is_subscribed(user) -> bool:
    return user.subscription_status in SUBSCRIBED_STATUSES


def on_trial(user, now: Optional[datetime] = None) -> bool:
    """True while the trial is running and the user has not subscribed yet."""
    ends = getattr(user, "trial_ends_at", None)
    if ends is None or is_subscribed(user):
        return False
    return (now or datetime.utcnow()) < ends


def has_pro_access(user, now: Optional[datetime] = None) -> bool:
    """Pro limits and features: a paying subscriber or a running trial."""
    return is_subscribed(user) or on_trial(user, now)
