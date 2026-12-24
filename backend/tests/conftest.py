import os

# Before the app is imported: an in-memory database, and no real services
# even if backend/.env has keys in it.
os.environ.update(
    DATABASE_URL="sqlite://",
    ANTHROPIC_API_KEY="",
    RESEND_API_KEY="",
    POSTHOG_API_KEY="",
    STRIPE_SECRET_KEY="",
)

from collections import defaultdict
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.main import app
from app.models.models import DailyUsage, User
from app.services import ai, ip
from app.services.auth import get_current_user, require_user


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    yield session
    session.close()
    engine.dispose()


@pytest.fixture(autouse=True)
def fresh_limits(monkeypatch):
    """The per-IP limits live in module globals; start each test with none used."""
    for name in vars(ip).copy():
        if name.endswith("_attempts"):
            monkeypatch.setattr(ip, name, defaultdict(list))


@pytest.fixture
def users(db):
    """A free user and a paying Pro user."""
    free = User(email="free@test.local", password_hash="x")
    pro = User(email="pro@test.local", password_hash="x", subscription_status="active")
    db.add_all([free, pro])
    db.commit()
    return free, pro


@pytest.fixture
def used(db):
    """used() is the number of rewrites counted against today's limits."""
    total = func.coalesce(func.sum(DailyUsage.count), 0)
    return lambda: db.scalar(select(total))


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app, raise_server_exceptions=False)
    app.dependency_overrides.clear()


@pytest.fixture
def sign_in(client):
    """sign_in(user) makes the API see that user; sign_in(None) signs out."""
    current = {"user": None}

    def required():
        if current["user"] is None:
            raise HTTPException(status_code=401, detail="Authentication required")
        return current["user"]

    app.dependency_overrides[get_current_user] = lambda: current["user"]
    app.dependency_overrides[require_user] = required
    return lambda user: current.update(user=user)


class FakeClaude:
    """Replaces anthropic.Anthropic. Set .reply (or .replies, answered in turn,
    the last one repeating), .stop_reason or .error."""

    def __init__(self):
        self.reply = ""
        self.replies = []
        self.stop_reason = "end_turn"
        self.error = None
        self.calls = []
        self.messages = self

    def __call__(self, *args, **kwargs):
        return self

    def with_options(self, **kwargs):
        return self

    def _message(self):
        if len(self.replies) > 1:
            self.reply = self.replies.pop(0)
        elif self.replies:
            self.reply = self.replies[0]
        text = SimpleNamespace(type="text", text=self.reply)
        return SimpleNamespace(content=[text], stop_reason=self.stop_reason)

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return self._message()

    def stream(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        fake = self

        class Stream:
            text_stream = iter([fake.reply])

            def __enter__(self):
                return self

            def __exit__(self, *exc):
                return False

            def get_final_message(self):
                return fake._message()

        return Stream()


@pytest.fixture
def claude(monkeypatch):
    fake = FakeClaude()
    monkeypatch.setattr(ai.anthropic, "Anthropic", fake)
    monkeypatch.setattr(ai.settings, "anthropic_api_key", "test-key")
    return fake
