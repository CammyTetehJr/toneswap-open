from __future__ import annotations
from datetime import datetime
import stripe
from fastapi import APIRouter, Request, HTTPException, Depends
from sqlalchemy.orm import Session
from ..db.database import get_db
from ..models.models import User
from ..services import analytics
from ..services.plan import SUBSCRIBED_STATUSES
from ..config import get_settings

settings = get_settings()
router = APIRouter(prefix="/api/webhook", tags=["webhook"])


def _get_user_by_customer(db: Session, customer_id: str) -> User | None:
    return db.query(User).filter(User.stripe_customer_id == customer_id).first()


@router.post("/stripe")
async def stripe_webhook(request: Request, db: Session = Depends(get_db)):
    if not settings.stripe_secret_key or not settings.stripe_webhook_secret:
        raise HTTPException(status_code=503, detail="Stripe not configured")

    payload = await request.body()
    sig_header = request.headers.get("stripe-signature", "")

    try:
        stripe.api_key = settings.stripe_secret_key
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.stripe_webhook_secret
        )
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid Stripe signature")
    except Exception:
        raise HTTPException(status_code=400, detail="Malformed webhook payload")

    event_type = event["type"]
    data = event["data"]["object"]

    if event_type == "checkout.session.completed":
        session_id = data["id"]
        mode = data.get("mode")
        customer_id = data.get("customer")
        metadata = data.get("metadata") or {}
        user_id = metadata.get("user_id")

        if mode == "subscription":
            sub_id = data.get("subscription")
            user = None
            if user_id:
                user = db.query(User).filter(User.id == int(user_id)).first()
            if user:
                user.stripe_customer_id = customer_id
                user.subscription_id = sub_id
                user.subscription_status = "active"
                if sub_id:
                    try:
                        sub = stripe.Subscription.retrieve(sub_id)
                        period_end = sub.get("current_period_end")
                        if period_end:
                            user.subscription_period_end = datetime.utcfromtimestamp(period_end)
                    except Exception:
                        pass
                db.commit()

                # The browser may never return from Stripe, so report here.
                analytics.capture(
                    user.id,
                    "upgrade_completed",
                    {
                        "plan": metadata.get("plan") or "unknown",
                        "amount_total": data.get("amount_total"),
                        "currency": data.get("currency"),
                        "stripe_session_id": session_id,
                    },
                )
                # $set refreshes the person's plan before their next identify.
                analytics.capture(
                    user.id,
                    "subscription_started",
                    {
                        "plan": metadata.get("plan") or "unknown",
                        "amount_total": data.get("amount_total"),
                        "currency": data.get("currency"),
                        "stripe_subscription_id": sub_id,
                        "stripe_session_id": session_id,
                        "$set": {"plan": "pro", "subscription_status": "active"},
                    },
                )

    elif event_type == "customer.subscription.updated":
        customer_id = data.get("customer")
        user = _get_user_by_customer(db, customer_id)
        if user:
            status = data.get("status")
            user.subscription_status = status if status in SUBSCRIBED_STATUSES else None
            user.subscription_id = data.get("id")
            period_end = data.get("current_period_end")
            if period_end:
                user.subscription_period_end = datetime.utcfromtimestamp(period_end)
            db.commit()

    elif event_type == "invoice.paid":
        # Renewals only; the first invoice is reported as subscription_started.
        if data.get("billing_reason") == "subscription_cycle":
            user = _get_user_by_customer(db, data.get("customer"))
            if user:
                # Newer Stripe API versions move the subscription id under
                # parent.subscription_details.
                parent = (data.get("parent") or {}).get("subscription_details") or {}
                analytics.capture(
                    user.id,
                    "subscription_renewed",
                    {
                        "amount_paid": data.get("amount_paid"),
                        "currency": data.get("currency"),
                        "stripe_subscription_id": data.get("subscription") or parent.get("subscription"),
                        "stripe_invoice_id": data.get("id"),
                        "$set": {"plan": "pro", "subscription_status": "active"},
                    },
                )

    elif event_type == "customer.subscription.deleted":
        customer_id = data.get("customer")
        user = _get_user_by_customer(db, customer_id)
        # An older subscription ending must not cancel the current one.
        if user and data.get("id") == user.subscription_id:
            # Fires when the period actually ends, not when the user clicks cancel.
            analytics.capture(
                user.id,
                "subscription_canceled",
                {
                    "stripe_subscription_id": data.get("id"),
                    "cancellation_reason": (data.get("cancellation_details") or {}).get("reason"),
                    "$set": {"plan": "free", "subscription_status": None},
                },
            )
            user.subscription_status = None
            user.subscription_id = None
            user.subscription_period_end = None
            db.commit()

    return {"status": "ok"}
