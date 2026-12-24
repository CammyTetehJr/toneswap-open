import re
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.models.models import DailyUsage
from app.routes import paraphrase
from app.services import ip, tones
from app.services.rate_limit import check_and_consume

DRAFT = "Please send me the report by Friday if you can manage it."


def test_guest_gets_three_rewrites_per_ip(db):
    runs = [check_and_consume(db, None, "203.0.113.9") for _ in range(4)]
    assert [r["allowed"] for r in runs] == [True, True, True, False]
    assert [r["daily_remaining"] for r in runs] == [2, 1, 0, 0]
    assert runs[3]["reason"] == "guest_limit"
    assert check_and_consume(db, None, "203.0.113.10")["allowed"]


def test_fourth_guest_rewrite_is_refused(db, client, sign_in):
    sign_in(None)
    for _ in range(3):
        check_and_consume(db, None, "testclient")
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": "professional"})
    assert r.status_code == 429
    assert r.json()["detail"] == {
        "code": "guest_limit",
        "message": "You've used your 3 free rewrites for today. "
        "Create a free account for 5 a day.",
    }


@pytest.fixture
def quota(monkeypatch):
    """Stops each rewrite at the quota check and records who reached it."""
    reached = []

    def consume(db, user, ip):
        reached.append(user.email if user else "guest")
        return {"allowed": False, "reason": "daily_limit"}

    monkeypatch.setattr(paraphrase, "check_and_consume", consume)
    return reached


@pytest.mark.parametrize("signed_in", [False, True])
def test_pro_tone_is_refused_before_quota(client, sign_in, quota, users, signed_in):
    sign_in(users[0] if signed_in else None)
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": "research_paper"})
    assert r.status_code == 403
    assert r.json()["detail"]["code"] == "pro_tone"
    assert quota == []


@pytest.mark.parametrize(
    "who, tone, mode",
    [
        ("pro", "research_paper", "rewrite"),
        ("free", "professional", "rewrite"),
        ("free", "essay_paragraph", "rewrite"),
        ("free", "research_paper", "polish"),
    ],
)
def test_allowed_tones_reach_quota(client, sign_in, quota, users, who, tone, mode):
    sign_in(users[1] if who == "pro" else users[0])
    body = {"text": DRAFT, "tone": tone, "mode": mode}
    assert client.post("/api/paraphrase", json=body).status_code == 429
    assert len(quota) == 1


def test_voice_learning_preference_round_trips(db, client, sign_in, users):
    free = users[0]
    sign_in(free)
    assert client.get("/api/auth/me").json()["voice_learning_enabled"] is True
    r = client.patch("/api/auth/preferences", json={"voice_learning_enabled": False})
    assert r.json()["voice_learning_enabled"] is False
    db.refresh(free)
    assert free.voice_learning_enabled is False


FRONTEND_TONES = (Path(__file__).parents[2] / "frontend/src/lib/tones.ts").read_text()


def _frontend_list(pattern):
    return set(
        re.findall(r"'(\w+)'", re.search(pattern, FRONTEND_TONES, re.S).group(1))
    )


def test_frontend_locks_the_same_pro_tones():
    assert tones.PRO_TONES == _frontend_list(r"const PRO_TONES[^=]*= \[(.*?)\]")


def test_server_accepts_exactly_the_tones_the_frontend_sends():
    assert paraphrase.VALID_TONES == _frontend_list(r"type Tone =(.*?)\n\n")


@pytest.mark.parametrize("tone", ["story", "tweet_thread", "persuasive"])
def test_retired_tones_are_refused(client, sign_in, quota, users, tone):
    sign_in(users[1])
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": tone})
    assert r.status_code == 400
    assert quota == []


def test_client_ip_ignores_forwarded_for():
    spoofed = {"X-Forwarded-For": "198.51.100.7"}
    assert (
        ip.get_client_ip(
            SimpleNamespace(client=SimpleNamespace(host="10.0.0.1"), headers=spoofed)
        )
        == "10.0.0.1"
    )


def test_limits_forget_keys_with_no_recent_attempts(monkeypatch):
    ip.record_tone_check("203.0.113.5")
    monkeypatch.setattr(ip.time, "time", lambda: 10**12)
    assert ip.check_tone_check_rate_limit("203.0.113.5")
    assert ip.check_tone_check_rate_limit("203.0.113.6")
    assert dict(ip._tone_check_attempts) == {}


def test_daily_usage_counts_the_utc_day(db):
    check_and_consume(db, None, "203.0.113.9")
    assert db.query(DailyUsage).one().date == datetime.now(timezone.utc).date()
