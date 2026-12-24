from __future__ import annotations
from typing import Optional
import stripe
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..db.database import get_db
from ..models.models import User
from ..services.auth import require_user, get_current_user
from ..services.rate_limit import get_balance
from ..services.ip import get_client_ip
from ..config import get_settings

settings = get_settings()
router = APIRouter(prefix="/api/credits", tags=["credits"])

class SubscribeRequest(BaseModel):
    plan: str  # "monthly" | "annual"


@router.get("/balance")
def balance(
    request: Request,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user),
):
    ip = get_client_ip(request)
    return get_balance(db, user, ip)


@router.post("/subscribe")
def create_subscription_checkout(
    body: SubscribeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    if not settings.stripe_secret_key:
        raise HTTPException(status_code=503, detail="Stripe is not configured")

    if body.plan == "monthly":
        price_id = settings.stripe_price_pro_monthly
    elif body.plan == "annual":
        price_id = settings.stripe_price_pro_annual
    else:
        raise HTTPException(status_code=400, detail="Invalid plan. Use 'monthly' or 'annual'.")

    if not price_id:
        raise HTTPException(status_code=503, detail="Stripe price not configured for this plan")

    stripe.api_key = settings.stripe_secret_key

    customer_id = user.stripe_customer_id or None

    session = stripe.checkout.Session.create(
        payment_method_types=["card"],
        line_items=[{"price": price_id, "quantity": 1}],
        mode="subscription",
        customer=customer_id,
        customer_email=None if customer_id else user.email,
        success_url=f"{settings.frontend_url}/dashboard?sub=success",
        cancel_url=f"{settings.frontend_url}/dashboard?sub=cancel",
        # plan lets the webhook report monthly vs annual.
        metadata={"user_id": str(user.id), "plan": body.plan},
    )

    return {"checkout_url": session.url}


@router.post("/portal")
def create_billing_portal(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    if not settings.stripe_secret_key:
        raise HTTPException(status_code=503, detail="Stripe is not configured")

    if not user.stripe_customer_id:
        raise HTTPException(status_code=400, detail="No active subscription found")

    stripe.api_key = settings.stripe_secret_key

    session = stripe.billing_portal.Session.create(
        customer=user.stripe_customer_id,
        return_url=f"{settings.frontend_url}/dashboard",
    )

    return {"portal_url": session.url}
