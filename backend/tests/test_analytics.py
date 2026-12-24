import logging
import sys
from types import ModuleType

import pytest

from app.models.models import DailyUsage, Rewrite, User
from app.services import analytics
from app.services.rate_limit import utc_today

PROD = "https://example.com"


class FakePosthog:
    def __init__(self, **kwargs):
        self.events = []

    def capture(self, **kwargs):
        self.events.append(kwargs)


@pytest.fixture
def posthog(monkeypatch):
    """Configures a production backend with the posthog package faked."""
    module = ModuleType("posthog")
    module.Posthog = FakePosthog
    monkeypatch.setitem(sys.modules, "posthog", module)
    monkeypatch.setattr(analytics, "_client", None)
    monkeypatch.setattr(analytics, "_init_failed", False)
    monkeypatch.setattr(analytics.settings, "posthog_api_key", "phc_test")
    monkeypatch.setattr(analytics.settings, "frontend_url", PROD)
    return module


@pytest.mark.parametrize(
    "key, url, reports",
    [
        ("phc_test", PROD, True),
        ("", PROD, False),
        ("phc_test", "http://localhost:5173", False),
        ("phc_test", "http://toneswap.local", False),
    ],
)
def test_reports_only_from_configured_production(
    posthog, monkeypatch, key, url, reports
):
    monkeypatch.setattr(analytics.settings, "posthog_api_key", key)
    monkeypatch.setattr(analytics.settings, "frontend_url", url)
    assert isinstance(analytics._get_client(), FakePosthog) is reports


def test_capture_uses_the_frontend_distinct_id(posthog):
    analytics.capture(42, "upgrade_completed", {"plan": "monthly"})
    [event] = analytics._client.events
    assert event == {
        "distinct_id": "42",
        "event": "upgrade_completed",
        "properties": {"plan": "monthly"},
    }


def test_capture_never_raises(posthog, monkeypatch):
    def boom(**kwargs):
        raise RuntimeError("boom")

    monkeypatch.setattr(FakePosthog, "capture", boom)
    analytics.capture(1, "upgrade_completed")


def test_failed_init_logs_once(posthog, monkeypatch, caplog):
    monkeypatch.setitem(sys.modules, "posthog", None)
    with caplog.at_level(logging.ERROR, logger=analytics.logger.name):
        for _ in range(3):
            analytics.capture(1, "x")
        analytics.flush()
    assert len(caplog.records) == 1


def test_stats_count_users_and_rewrites_including_guests(db, client):
    user = User(email="s@test.local", password_hash="x")
    db.add(user)
    db.flush()
    rewrite = {"original_text": "a", "rewritten_text": "b", "word_count": 1}
    db.add_all(
        [
            Rewrite(user_id=user.id, tone="casual", **rewrite),
            Rewrite(user_id=user.id, tone="casual", **rewrite),
            DailyUsage(ip="1.1.1.1", date=utc_today(), count=3),
            DailyUsage(ip="2.2.2.2", date=utc_today(), count=2),
            DailyUsage(user_id=user.id, date=utc_today(), count=4),
        ]
    )
    db.commit()
    assert client.get("/api/stats").json() == {"users": 1, "rewrites": 7}
