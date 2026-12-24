from datetime import datetime, timedelta

import jwt
import pytest

from app.config import Settings, ensure_jwt_secret, get_settings
from app.models.models import User
from app.routes import auth
from app.services import email as email_service
from app.services.auth import hash_password

PASSWORD = "first-pass-1"


@pytest.fixture
def google(monkeypatch):
    """Accepts any id_token as the Google account in the returned dict."""
    account = {"sub": "g-1", "email": "new@gmail.com", "email_verified": True}
    monkeypatch.setattr(auth.settings, "google_client_id", "client-id")
    monkeypatch.setattr(auth.google_id_token, "verify_oauth2_token", lambda *a: account)
    return account


def signup(client, address="new@example.com"):
    body = {"email": address, "password": PASSWORD}
    return client.post("/api/auth/signup", json=body)


def google_sign_in(client):
    return client.post("/api/auth/google", json={"id_token": "x"})


@pytest.mark.parametrize(
    "address, blocked",
    [
        ("user@test.com", True),
        ("User@Test.COM", True),
        ("bounce@mail.resend.app", True),
        ("probert@gmail.com", False),
        ("me@contest.com", False),
    ],
)
def test_email_blocklist(address, blocked):
    assert auth._is_blocked_email(address) is blocked


def test_blocked_email_is_refused_on_signup(client):
    assert signup(client, "user@test.com").status_code == 400


def test_blocked_email_is_refused_on_google(client, google):
    google["email"] = "user@test.com"
    assert google_sign_in(client).status_code == 400


def test_signup_is_new_and_login_is_not(client):
    assert signup(client).json()["is_new"] is True
    body = {"email": "new@example.com", "password": PASSWORD}
    assert client.post("/api/auth/login", json=body).json()["is_new"] is False


def test_google_is_new_only_on_first_sign_in(client, google):
    assert google_sign_in(client).json()["is_new"] is True
    assert google_sign_in(client).json()["is_new"] is False


def test_google_linking_existing_account_is_not_new(db, client, google):
    db.add(User(email="new@gmail.com", password_hash=""))
    db.commit()
    assert google_sign_in(client).json()["is_new"] is False


def test_google_never_links_a_password_account(db, client, google):
    db.add(User(email="new@gmail.com", password_hash=hash_password(PASSWORD)))
    db.commit()
    assert google_sign_in(client).status_code == 409


def test_signup_limit_per_ip_covers_both_paths(client, google):
    assert signup(client, "a@example.com").status_code == 200
    assert signup(client, "b@example.com").status_code == 200
    assert google_sign_in(client).status_code == 200
    assert signup(client, "c@example.com").status_code == 429
    google["sub"], google["email"] = "g-2", "other@gmail.com"
    assert google_sign_in(client).status_code == 429


def test_signup_limit_lets_returning_google_users_in(client, google):
    google_sign_in(client)
    signup(client, "a@example.com")
    signup(client, "b@example.com")
    assert google_sign_in(client).status_code == 200


@pytest.fixture
def account(db):
    user = User(email="sess@example.com", password_hash=hash_password(PASSWORD))
    db.add(user)
    db.commit()
    return user


def login(client, password=PASSWORD):
    body = {"email": "sess@example.com", "password": password}
    return client.post("/api/auth/login", json=body).json()["token"]


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def me(client, token):
    return client.get("/api/auth/me", headers=bearer(token)).status_code


def test_token_without_version_claim_is_accepted(client, account):
    s = get_settings()
    claims = {"sub": str(account.id), "exp": datetime.utcnow() + timedelta(days=1)}
    token = jwt.encode(claims, s.jwt_secret, algorithm=s.jwt_algorithm)
    assert me(client, token) == 200


def test_reset_password_ends_old_sessions(db, client, account):
    old = login(client)
    account.reset_token = "reset-tok"
    account.reset_token_expires_at = datetime.utcnow() + timedelta(hours=1)
    db.commit()
    body = {"token": "reset-tok", "password": "second-pass-2"}
    assert client.post("/api/auth/reset-password", json=body).status_code == 204
    assert me(client, old) == 401
    assert me(client, login(client, "second-pass-2")) == 200


def test_logout_all_keeps_only_the_returned_token(client, account):
    old = login(client)
    r = client.post("/api/auth/logout-all", headers=bearer(old))
    assert me(client, old) == 401
    assert me(client, r.json()["token"]) == 200


def test_email_change_applies_on_confirm_and_ends_sessions(
    db, client, account, monkeypatch
):
    sent = []
    monkeypatch.setattr(
        email_service,
        "send_email_change_confirmation",
        lambda to, token: sent.append((to, token)),
    )
    token = login(client)
    body = {"new_email": "New@Example.com", "password": PASSWORD}
    r = client.post("/api/auth/change-email", json=body, headers=bearer(token))
    assert r.status_code == 200
    db.refresh(account)
    assert account.email == "sess@example.com"

    [(to, link_token)] = sent
    assert to == "new@example.com"
    r = client.get("/api/auth/confirm-email-change", params={"token": link_token})
    assert r.status_code == 200
    db.refresh(account)
    assert account.email == "new@example.com"
    assert me(client, token) == 401


def test_email_change_needs_the_password(client, account):
    body = {"new_email": "new@example.com", "password": "wrong-pass"}
    r = client.post("/api/auth/change-email", json=body, headers=bearer(login(client)))
    assert r.status_code == 400


def test_unverified_google_email_is_refused(client, google):
    google["email_verified"] = False
    assert google_sign_in(client).status_code == 400


def test_email_is_stored_lowercase_and_matched_any_case(db, client):
    assert signup(client, " New@Example.COM ").status_code == 200
    assert db.query(User).one().email == "new@example.com"
    body = {"email": "NEW@example.com", "password": PASSWORD}
    assert client.post("/api/auth/login", json=body).status_code == 200
    assert signup(client, "new@EXAMPLE.com").status_code == 409


def test_concurrent_duplicate_signup_gets_409(db, client, monkeypatch):
    signup(client)
    monkeypatch.setattr(auth, "_find_by_email", lambda db, email: None)
    r = signup(client)
    assert r.status_code == 409
    assert r.json()["detail"] == auth.EMAIL_TAKEN


@pytest.mark.parametrize("secret", ["", "too-short"])
def test_production_refuses_a_missing_or_short_jwt_secret(secret):
    with pytest.raises(RuntimeError):
        ensure_jwt_secret(Settings(production=True, jwt_secret=secret))


def test_development_without_jwt_secret_gets_a_random_one():
    first, second = Settings(jwt_secret=""), Settings(jwt_secret="")
    ensure_jwt_secret(first)
    ensure_jwt_secret(second)
    assert len(first.jwt_secret) == 64
    assert first.jwt_secret != second.jwt_secret
