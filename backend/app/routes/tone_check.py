"""The email tone checker: how an email will come across, before you send it.

Public and free: no account, and nothing spent from the daily rewrite
allowance. Runs ai.check_tone and adds signals from services/tone_signals.
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..services import ai, tone_signals
from ..services.ip import check_tone_check_rate_limit, get_client_ip, record_tone_check
from ..services.model_errors import model_call

router = APIRouter(prefix="/api/tone-check", tags=["tone-check"])

MIN_WORDS = 5
MAX_WORDS = 500
MAX_CHARS = 4000


class ToneCheckRequest(BaseModel):
    text: str


class Signal(BaseModel):
    key: str
    label: str
    value: str
    note: str = ""


class ToneCheckResponse(BaseModel):
    tone: str
    read: str
    issues: list[str]
    suggestion: str
    signals: list[Signal]


@router.post("", response_model=ToneCheckResponse)
def tone_check(body: ToneCheckRequest, request: Request):
    text = body.text.strip()
    words = len(text.split())
    if words < MIN_WORDS:
        raise HTTPException(status_code=422, detail=f"Paste at least {MIN_WORDS} words of your email.")
    if words > MAX_WORDS or len(text) > MAX_CHARS:
        raise HTTPException(status_code=413, detail=f"Keep it under {MAX_WORDS} words. Check one email at a time.")
    ip = get_client_ip(request)
    if not check_tone_check_rate_limit(ip):
        raise HTTPException(status_code=429, detail="You've checked a lot of emails this hour. Try again later.")
    record_tone_check(ip)
    with model_call("tone check"):
        result = ai.check_tone(text)
    return ToneCheckResponse(**result, signals=tone_signals.signals(text))
