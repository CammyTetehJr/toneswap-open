import importlib.util
import re
from pathlib import Path

import pytest
from sqlalchemy.orm import sessionmaker

from app.models.models import Rewrite, User
from app.services import email

DIGEST_SCRIPT = Path(__file__).parents[2] / "scripts" / "send_digest.py"

TO = "a@b.test"
DIGEST = {
    "rewrites": 12,
    "prev_rewrites": 9,
    "top_tone": "professional",
    "active_days": 4,
    "sample_count": 5,
    "avg_voice_score": 78,
}
EMPTY_DIGEST = {
    "rewrites": 1,
    "prev_rewrites": 0,
    "top_tone": "",
    "active_days": 1,
    "sample_count": 0,
    "avg_voice_score": None,
}
STATS = {"total_rewrites": 12, "voice_samples": 2}
EMPTY_STATS = {"total_rewrites": 0, "voice_samples": 0}

SCHEDULED = {
    "digest": lambda: email.send_weekly_digest_email(TO, 7, DIGEST),
    "digest_empty": lambda: email.send_weekly_digest_email(TO, 7, EMPTY_DIGEST),
    "voice_nudge": lambda: email.send_nurture_voice_nudge(TO, 7),
    "reengagement": lambda: email.send_nurture_reengagement(TO, 7),
    "pro_pitch": lambda: email.send_nurture_pro_pitch(TO, 7, STATS),
    "trial_ending": lambda: email.send_trial_ending_email(TO, 7, STATS),
    "trial_ending_empty": lambda: email.send_trial_ending_email(TO, 7, EMPTY_STATS),
    "trial_ended": lambda: email.send_trial_ended_email(TO, 7, STATS),
    "trial_ended_empty": lambda: email.send_trial_ended_email(TO, 7, EMPTY_STATS),
}
EMAILS = {
    "welcome": lambda: email.send_welcome_email(TO),
    "reset": lambda: email.send_password_reset_email(TO, "TOKR"),
    "email_change": lambda: email.send_email_change_confirmation(TO, "TOKC"),
    **SCHEDULED,
}


@pytest.fixture
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(email.settings, "resend_api_key", "re_test")
    monkeypatch.setattr(email.resend.Emails, "send", sent.append)
    return sent


def render(outbox, name):
    EMAILS[name]()
    [message] = outbox
    return message["html"]


@pytest.mark.parametrize("name", EMAILS)
def test_email_uses_the_plain_layout(outbox, name):
    html = render(outbox, name)
    assert "display:none;max-height:0" in html
    assert f"{email._site()}/apple-touch-icon.png" in html
    assert ">ToneSwap</td>" in html
    assert set(re.findall(r"border-radius:\s*([^;\"]+)", html)) <= {"6px"}
    backgrounds = re.findall(r"background(?:-color)?:\s*(#[0-9a-fA-F]{3,6})", html)
    assert {bg.lower() for bg in backgrounds} <= {"#ffffff", "#fff", email.INK.lower()}
    assert html.count(f"{email.INK};color:{email.PAPER}") <= 1


@pytest.mark.parametrize("name", EMAILS)
def test_email_has_no_placeholders_or_dashes(outbox, name):
    html = render(outbox, name)
    assert not re.search(r"\{[a-z_]+\}", html)
    assert not re.search("[–—]|&mdash;|&ndash;", html)


@pytest.mark.parametrize("name", EMAILS)
def test_site_links_carry_utm_tags_and_token_links_do_not(outbox, name):
    html = render(outbox, name)
    links = re.findall(r'href="(' + re.escape(email._site()) + '[^"]*)"', html)
    assert links
    for url in links:
        if "/api/" in url or "token=" in url:
            assert "utm_" not in url
        else:
            assert "utm_source=email" in url and "utm_campaign=" in url


@pytest.mark.parametrize(
    "name, link",
    [
        ("reset", "reset-password?token=TOKR"),
        ("email_change", "confirm-email-change?token=TOKC"),
    ],
)
def test_token_email_has_button_and_raw_fallback(outbox, name, link):
    assert render(outbox, name).count(link) >= 2


@pytest.mark.parametrize("name", SCHEDULED)
def test_scheduled_email_has_unsubscribe_link(outbox, name):
    assert f"token={email.make_unsubscribe_token(7, TO)}" in render(outbox, name)


def test_unsubscribe_link_stops_emails(db, client, outbox):
    user = User(email=TO, password_hash="x")
    db.add(user)
    db.commit()
    email.send_weekly_digest_email(TO, user.id, DIGEST)
    [url] = re.findall(
        r'href="[^"]*(/api/auth/unsubscribe-digest[^"]*)"', outbox[0]["html"]
    )
    assert client.get(url).status_code == 200
    db.refresh(user)
    assert user.digest_unsubscribed is True


@pytest.mark.parametrize(
    "url",
    [
        "/api/auth/confirm-email-change?token=nope",
        "/api/auth/unsubscribe-digest?uid=999999&token=nope",
    ],
)
def test_bad_email_link_shows_an_error_page(client, url):
    r = client.get(url)
    assert r.status_code == 400
    assert "text/html" in r.headers["content-type"]


def test_unsubscribe_with_a_non_ascii_token_is_refused(db, client):
    user = User(email=TO, password_hash="x")
    db.add(user)
    db.commit()
    r = client.get(
        "/api/auth/unsubscribe-digest", params={"uid": user.id, "token": "é" * 32}
    )
    assert r.status_code == 400


def test_missing_resend_key_warns_once(caplog):
    email._warn_not_configured.cache_clear()
    email.send_welcome_email(TO)
    email.send_welcome_email(TO)
    assert caplog.text.count("RESEND_API_KEY is not set") == 1


def test_email_limits_come_from_settings(outbox, monkeypatch):
    monkeypatch.setattr(email.settings, "trial_daily_limit", 42)
    monkeypatch.setattr(email.settings, "pro_daily_limit", 77)
    assert "42 rewrites a day" in render(outbox, "welcome")
    outbox.clear()
    ending = render(outbox, "trial_ending")
    assert "77 a day" in ending
    assert "$" not in ending


@pytest.fixture
def digest(db, monkeypatch):
    """scripts/send_digest.py on the test database."""
    monkeypatch.chdir(Path.cwd())  # the script chdirs on import
    spec = importlib.util.spec_from_file_location("send_digest", DIGEST_SCRIPT)
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    monkeypatch.setattr(script, "SessionLocal", sessionmaker(bind=db.get_bind()))
    user = User(email=TO, password_hash="x")
    db.add(user)
    db.flush()
    db.add(
        Rewrite(
            user_id=user.id,
            original_text="a",
            rewritten_text="b",
            tone="casual",
            word_count=1,
        )
    )
    db.commit()
    return script


def test_digest_sends_without_printing_addresses(digest, outbox, capsys):
    digest.run()
    assert len(outbox) == 1
    assert "@" not in capsys.readouterr().out


def test_digest_sends_nothing_without_email_configured(digest, monkeypatch):
    monkeypatch.setattr(email.settings, "resend_api_key", "")
    sent = []
    monkeypatch.setattr(email.resend.Emails, "send", sent.append)
    with pytest.raises(SystemExit):
        digest.run()
    assert sent == []
