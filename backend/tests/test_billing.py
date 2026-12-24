from types import SimpleNamespace

import pytest
import stripe

from app.models.models import User
from app.routes import credits, webhook
from app.services.plan import has_pro_access

PRO = {"plan": "pro", "subscription_status": "active"}
CHECKOUT = {
    "id": "cs_1",
    "mode": "subscription",
    "customer": "cus_1",
    "subscription": "sub_1",
    "amount_total": 999,
    "currency": "usd",
}
INVOICE = {
    "id": "in_1",
    "customer": "cus_1",
    "amount_paid": 999,
    "currency": "usd",
    "billing_reason": "subscription_cycle",
}


@pytest.fixture
def user(db):
    user = User(email="pay@test.local", password_hash="x", stripe_customer_id="cus_1")
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def events(monkeypatch):
    sent = []
    monkeypatch.setattr(
        webhook.analytics,
        "capture",
        lambda uid, event, props=None: sent.append((uid, event, props)),
    )
    return sent


@pytest.fixture
def deliver(client, monkeypatch):
    """deliver(type, obj) posts a Stripe event to the webhook, signature skipped."""
    monkeypatch.setattr(webhook.settings, "stripe_secret_key", "sk_test_x")
    monkeypatch.setattr(webhook.settings, "stripe_webhook_secret", "whsec_x")
    monkeypatch.setattr(
        stripe.Subscription, "retrieve", lambda sid: {"current_period_end": 1893456000}
    )

    def post(event_type, obj):
        event = {"type": event_type, "data": {"object": obj}}
        monkeypatch.setattr(stripe.Webhook, "construct_event", lambda *a: event)
        r = client.post("/api/webhook/stripe", content=b"{}")
        assert r.status_code == 200
        return r

    return post


def named(events, name):
    return [(uid, props) for uid, event, props in events if event == name]


def test_subscription_checkout_activates_and_reports(db, user, events, deliver):
    metadata = {"user_id": str(user.id), "plan": "monthly"}
    deliver("checkout.session.completed", {**CHECKOUT, "metadata": metadata})
    db.refresh(user)
    assert user.subscription_status == "active"
    assert user.subscription_id == "sub_1"
    assert len(named(events, "upgrade_completed")) == 1
    [(uid, props)] = named(events, "subscription_started")
    assert uid == user.id
    assert props["plan"] == "monthly"
    assert props["amount_total"] == 999
    assert props["stripe_subscription_id"] == "sub_1"
    assert props["$set"] == PRO


def test_one_time_payment_is_not_a_subscription(user, events, deliver):
    payment = {"id": "cs_2", "mode": "payment", "customer": "cus_1", "metadata": {}}
    deliver("checkout.session.completed", payment)
    assert events == []


@pytest.mark.parametrize(
    "extra, sub_id",
    [
        ({"subscription": "sub_1"}, "sub_1"),
        ({"parent": {"subscription_details": {"subscription": "sub_2"}}}, "sub_2"),
    ],
)
def test_recurring_invoice_reports_renewal(user, events, deliver, extra, sub_id):
    deliver("invoice.paid", {**INVOICE, **extra})
    [(uid, props)] = named(events, "subscription_renewed")
    assert uid == user.id
    assert props["stripe_subscription_id"] == sub_id
    assert props["amount_paid"] == 999
    assert props["$set"] == PRO


def test_first_invoice_is_not_a_renewal(user, events, deliver):
    deliver("invoice.paid", {**INVOICE, "billing_reason": "subscription_create"})
    assert events == []


def test_subscription_deleted_resets_plan_and_reports(db, user, events, deliver):
    user.subscription_status, user.subscription_id = "active", "sub_1"
    db.commit()
    reason = {"reason": "cancellation_requested"}
    obj = {"id": "sub_1", "customer": "cus_1", "cancellation_details": reason}
    deliver("customer.subscription.deleted", obj)

    [(uid, props)] = named(events, "subscription_canceled")
    assert uid == user.id
    assert props["stripe_subscription_id"] == "sub_1"
    assert props["cancellation_reason"] == "cancellation_requested"
    assert props["$set"] == {"plan": "free", "subscription_status": None}
    db.refresh(user)
    assert user.subscription_status is None
    assert user.subscription_id is None


@pytest.mark.parametrize("plan", ["monthly", "annual"])
def test_checkout_sends_plan_to_stripe(user, client, sign_in, monkeypatch, plan):
    sessions = []

    def create(**kwargs):
        sessions.append(kwargs)
        return SimpleNamespace(url="https://checkout.test")

    monkeypatch.setattr(credits.settings, "stripe_secret_key", "sk_test_x")
    monkeypatch.setattr(credits.settings, f"stripe_price_pro_{plan}", "price_x")
    monkeypatch.setattr(stripe.checkout.Session, "create", create)
    sign_in(user)
    r = client.post("/api/credits/subscribe", json={"plan": plan})
    assert r.json() == {"checkout_url": "https://checkout.test"}
    assert sessions[0]["metadata"] == {"user_id": str(user.id), "plan": plan}


@pytest.mark.parametrize(
    "status, kept",
    [("active", True), ("trialing", True), ("past_due", True), ("unpaid", False)],
)
def test_subscription_update_keeps_pro_while_stripe_retries(
    db, user, deliver, status, kept
):
    deliver(
        "customer.subscription.updated",
        {"id": "sub_1", "customer": "cus_1", "status": status},
    )
    db.refresh(user)
    assert has_pro_access(user) is kept


def test_deleting_an_old_subscription_keeps_the_current_one(db, user, events, deliver):
    user.subscription_status, user.subscription_id = "active", "sub_2"
    db.commit()
    deliver("customer.subscription.deleted", {"id": "sub_1", "customer": "cus_1"})
    db.refresh(user)
    assert user.subscription_id == "sub_2"
    assert events == []
