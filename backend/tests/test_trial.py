import importlib.util
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy.orm import sessionmaker

from app.config import get_settings
from app.models.models import User
from app.routes import auth, paraphrase
from app.services import plan, rate_limit

settings = get_settings()
NURTURE = Path(__file__).parents[2] / "scripts" / "send_nurture.py"


def test_signup_starts_a_fourteen_day_trial(db, client, monkeypatch):
    events = []
    monkeypatch.setattr(
        auth.analytics, "capture", lambda uid, event, props=None: events.append(event)
    )
    body = {"email": "trial@example.com", "password": "longenough1"}
    user = client.post("/api/auth/signup", json=body).json()["user"]

    assert user["on_trial"] is True
    assert user["is_pro"] is True
    left = datetime.fromisoformat(user["trial_ends_at"]) - datetime.utcnow()
    assert timedelta(days=13, hours=23) < left <= timedelta(days=14)
    assert events == ["trial_started"]


def make_user(trial_days, subscribed=False):
    return User(
        email="t@test.local",
        password_hash="x",
        subscription_status="active" if subscribed else None,
        trial_ends_at=datetime.utcnow() + timedelta(days=trial_days),
    )


@pytest.mark.parametrize(
    "trial_days, subscribed, limit, on_trial",
    [
        (5, False, settings.trial_daily_limit, True),
        (5, True, settings.pro_daily_limit, False),
        (-1, False, settings.free_daily_limit, False),
    ],
)
def test_daily_limit_follows_plan(db, trial_days, subscribed, limit, on_trial):
    user = make_user(trial_days, subscribed)
    db.add(user)
    db.commit()
    assert rate_limit.get_balance(db, user, "1.1.1.1")["daily_limit"] == limit
    assert plan.on_trial(user) is on_trial


@pytest.mark.parametrize("trial_days, status", [(5, 429), (-1, 403)])
def test_pro_tone_open_only_during_trial(
    db, client, sign_in, monkeypatch, trial_days, status
):
    user = make_user(trial_days)
    db.add(user)
    db.commit()
    sign_in(user)
    monkeypatch.setattr(
        paraphrase,
        "check_and_consume",
        lambda *a: {"allowed": False, "reason": "daily_limit"},
    )
    body = {"text": "Please send me the report by Friday.", "tone": "research_paper"}
    assert client.post("/api/paraphrase", json=body).status_code == status


@pytest.fixture
def nurture(db, monkeypatch):
    """scripts/send_nurture.py on the test database, recording what it sends."""
    monkeypatch.chdir(Path.cwd())  # the script chdirs on import
    spec = importlib.util.spec_from_file_location("send_nurture", NURTURE)
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    monkeypatch.setattr(script, "SessionLocal", sessionmaker(bind=db.get_bind()))
    monkeypatch.setattr(settings, "resend_api_key", "re_test")

    script.sent = []
    mail = script.email_service
    for name, label in [
        ("send_trial_ending_email", "ending"),
        ("send_trial_ended_email", "ended"),
        ("send_nurture_reengagement", "reengage"),
    ]:
        monkeypatch.setattr(
            mail, name, lambda to, *a, label=label: script.sent.append((label, to))
        )
    monkeypatch.setattr(
        script.analytics, "capture", lambda uid, event, props: script.sent.append(event)
    )
    return script


def add_trial_user(db, address, ends_in):
    db.add(
        User(
            email=address,
            password_hash="x",
            nurture_stage=4,
            created_at=datetime.utcnow() - timedelta(days=13),
            trial_ends_at=datetime.utcnow() + ends_in,
        )
    )
    db.commit()


def test_nurture_sends_trial_ending_then_ended_once_each(db, nurture, capsys):
    add_trial_user(db, "t@test.local", timedelta(hours=30))
    nurture.run()
    assert nurture.sent == []

    db.query(User).one().trial_ends_at = datetime.utcnow() + timedelta(hours=20)
    db.commit()
    nurture.run()
    nurture.run()
    assert nurture.sent == [("ending", "t@test.local")]
    assert "@" not in capsys.readouterr().out

    db.query(User).one().trial_ends_at = datetime.utcnow() - timedelta(minutes=5)
    db.commit()
    nurture.run()
    nurture.run()
    assert nurture.sent[1:] == [("ended", "t@test.local"), "trial_ended"]


def test_nurture_stops_at_email_quota_and_retries_next_run(db, nurture, monkeypatch):
    for i in range(3):
        add_trial_user(db, f"q{i}@test.local", timedelta(hours=20))
    tries = []

    def over_quota(to, *a):
        tries.append(to)
        raise Exception("You have reached your daily email sending quota.")

    monkeypatch.setattr(nurture.email_service, "send_trial_ending_email", over_quota)
    nurture.run()
    assert len(tries) == 1

    monkeypatch.setattr(
        nurture.email_service,
        "send_trial_ending_email",
        lambda to, *a: nurture.sent.append(to),
    )
    nurture.run()
    assert sorted(nurture.sent) == ["q0@test.local", "q1@test.local", "q2@test.local"]


def test_nurture_sends_nothing_without_email_configured(db, nurture, monkeypatch):
    add_trial_user(db, "t@test.local", timedelta(hours=20))
    monkeypatch.setattr(settings, "resend_api_key", "")
    with pytest.raises(SystemExit):
        nurture.run()
    assert nurture.sent == []
    assert db.query(User).one().trial_emails_sent == 0
