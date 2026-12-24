from __future__ import annotations
import json
import logging
from typing import Iterator, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, sessionmaker
from ..db.database import get_db
from ..models.models import User, Rewrite, VoiceSample, VoiceProfile
from ..services.auth import get_current_user
from ..services.rate_limit import check_and_consume, refund_rewrite
from ..services.ip import get_client_ip
from ..services.tones import require_tone_access
from ..services import ai
from ..services import draft_check, voice_context
from ..services.model_errors import model_call
from ..services.voice_training import recompute_profile_async
from ..config import get_settings
from ..services.plan import has_pro_access

# Cap on rewrite inputs auto-collected as voice samples per user.
AUTO_SAMPLE_CAP = 20

settings = get_settings()
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/paraphrase", tags=["paraphrase"])

VALID_TONES = set(ai.TONE_DESCRIPTIONS)


# The "Tell the agent" line stays a short direction, not a prompt.
INSTRUCTION_MAX_CHARS = 300


class ParaphraseRequest(BaseModel):
    text: str
    tone: str
    length: Optional[str] = None  # 'shorter' | 'same' | 'longer'
    # Polish fixes errors without rewriting; it ignores tone and the fields below.
    mode: Optional[str] = "rewrite"  # 'rewrite' | 'polish'
    situation: Optional[str] = None  # reply | follow_up | say_no | apologize | ask
    # The user's own extra direction for this rewrite.
    instruction: Optional[str] = Field(default=None, max_length=INSTRUCTION_MAX_CHARS)
    # Who will read it (ai.RECIPIENTS).
    recipient: Optional[str] = None


class VoiceBreakdownItem(BaseModel):
    category: str
    label: str
    score: int

class DraftCheck(BaseModel):
    kept: list[str]
    missing: list[str]
    question: Optional[str] = None  # "kept" | "dropped"; None when the draft asked nothing


class ParaphraseResponse(BaseModel):
    result: str
    daily_remaining: int
    rewrite_id: Optional[int] = None
    voice_score: Optional[int] = None
    voice_breakdown: Optional[list[VoiceBreakdownItem]] = None
    tips: Optional[list[str]] = None
    # read and plan come from the same model call; check is computed locally.
    read: Optional[str] = None
    plan: Optional[str] = None
    check: Optional[DraftCheck] = None
    # True when this request auto-collected a new voice sample.
    sample_added: bool = False


def _draft_check(text: str, result: str) -> Optional[dict]:
    """Best-effort: a check that fails never fails the rewrite."""
    try:
        return draft_check.check(text, result)
    except Exception:
        logger.exception("draft check failed")
        return None


def count_words(text: str) -> int:
    return len(text.split())


REWRITE_FAILED = "ToneSwap could not rewrite that. Add a little more of your email and try again."


def _prepare(body: ParaphraseRequest, request: Request, db: Session, user: Optional[User]) -> dict:
    """Everything before the model call, shared by the one-shot and streamed
    routes: validation, word limits, the daily quota (consumed here) and the
    user's voice context. Raises HTTPException, so a streamed run that is over
    a limit answers with a normal JSON error before any streaming starts."""
    if body.mode not in ("rewrite", "polish"):
        raise HTTPException(status_code=400, detail="Invalid mode. Use 'rewrite' or 'polish'.")
    # Polish ignores tone, so only rewrite mode validates it.
    if body.mode == "rewrite" and body.tone not in VALID_TONES:
        raise HTTPException(status_code=400, detail=f"Invalid tone. Choose from: {', '.join(VALID_TONES)}")

    if body.situation is not None and body.situation not in ai.SITUATIONS:
        raise HTTPException(status_code=400, detail=f"Invalid situation. Choose from: {', '.join(ai.SITUATIONS)}")
    if body.recipient is not None and body.recipient not in ai.RECIPIENTS:
        raise HTTPException(status_code=400, detail=f"Invalid recipient. Choose from: {', '.join(ai.RECIPIENTS)}")

    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    is_pro = user is not None and has_pro_access(user)

    # Character cap, so one huge "word" cannot slip past the word limit.
    char_cap = 24000 if is_pro else 8000
    if len(text) > char_cap:
        raise HTTPException(status_code=400, detail="Text is too long.")

    word_count = count_words(text)

    if user is None:
        word_limit = settings.guest_word_limit
    elif is_pro:
        word_limit = settings.paid_word_limit
    else:
        word_limit = settings.free_word_limit

    if word_count > word_limit:
        upgrade_hint = (
            f" Upgrade to process up to {settings.paid_word_limit:,} words."
            if word_limit < settings.paid_word_limit else ""
        )
        raise HTTPException(
            status_code=400,
            detail=f"Text exceeds {word_limit:,}-word limit ({word_count:,} words).{upgrade_hint}",
        )

    # Polish ignores tone, so only rewrites are gated.
    if body.mode == "rewrite":
        require_tone_access(body.tone, is_pro)

    ip = get_client_ip(request)
    quota = check_and_consume(db, user, ip)

    if not quota["allowed"]:
        if quota["reason"] == "guest_limit":
            raise HTTPException(
                status_code=429,
                detail={"code": "guest_limit", "message": f"You've used your {settings.guest_daily_limit} free rewrites for today. Create a free account for {settings.free_daily_limit} a day."},
            )
        raise HTTPException(
            status_code=429,
            detail={"code": "daily_limit", "message": "You've used all your free daily paraphrases. Upgrade to Pro for more."},
        )

    style_examples = []
    voice_samples = []
    voice_profile = None
    fingerprint = None
    if user is not None:
        try:
            saved = (
                db.query(Rewrite)
                .filter(Rewrite.user_id == user.id, Rewrite.saved_as_style == True, Rewrite.tone == body.tone)  # noqa: E712
                .order_by(Rewrite.created_at.desc())
                .limit(3)
                .all()
            )
            style_examples = [{"original": r.original_text, "rewritten": r.rewritten_text} for r in saved]
        except Exception:
            pass
        voice = voice_context.load(db, user, voice_context.EMAIL_CONTEXTS)
        voice_profile, voice_samples, fingerprint = voice.profile, voice.samples, voice.fingerprint

    return {
        "text": text, "word_count": word_count, "is_pro": is_pro, "ip": ip, "quota": quota,
        "style_examples": style_examples, "voice_samples": voice_samples,
        "voice_profile": voice_profile, "fingerprint": fingerprint,
    }


def _label(body: ParaphraseRequest, prep: dict) -> str:
    return f"paraphrase {body.mode} tone={body.tone} words={prep['word_count']}"


@router.post("", response_model=ParaphraseResponse)
def paraphrase(
    body: ParaphraseRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user),
):
    prep = _prepare(body, request, db, user)
    text, ip = prep["text"], prep["ip"]
    voice_profile, voice_samples, fingerprint = prep["voice_profile"], prep["voice_samples"], prep["fingerprint"]

    with model_call(_label(body, prep), lambda: refund_rewrite(db, user, ip)):
        try:
            if body.mode == "polish":
                paraphrased, tips = ai.polish(text, voice_profile, voice_samples, fingerprint, is_pro=prep["is_pro"])
                notes = {}
            else:
                paraphrased, tips, notes = ai.paraphrase(text, body.tone, prep["style_examples"], voice_samples, voice_profile, fingerprint, length=body.length, is_pro=prep["is_pro"], situation=body.situation, instruction=body.instruction, recipient=body.recipient)
        except ai.RewriteFailed:
            # The model replied to the draft instead of rewriting it, even after a retry.
            refund_rewrite(db, user, ip)
            raise HTTPException(status_code=422, detail=REWRITE_FAILED)

    return _finish(body, prep, paraphrased, tips, notes, db, user, background_tasks)


def _finish(body: ParaphraseRequest, prep: dict, paraphrased: str, tips, notes: dict, db: Session, user: Optional[User], background_tasks: BackgroundTasks) -> ParaphraseResponse:
    """Everything after the model call, shared by both routes: the voice
    score, history, auto-collected voice samples and the response."""
    text, word_count, quota = prep["text"], prep["word_count"], prep["quota"]
    voice_profile, voice_samples, fingerprint = prep["voice_profile"], prep["voice_samples"], prep["fingerprint"]

    voice_result = ai.score_voice_match(paraphrased, voice_profile, voice_samples, fingerprint)
    voice_score: Optional[int] = voice_result["score"] or None
    voice_breakdown = voice_result.get("breakdown")

    rewrite_id: Optional[int] = None
    if user is not None:
        try:
            rewrite = Rewrite(
                user_id=user.id,
                original_text=text,
                rewritten_text=paraphrased,
                tone=body.tone,
                word_count=word_count,
                voice_score=voice_score,
            )
            db.add(rewrite)
            db.flush()
            rewrite_id = rewrite.id
            count = db.query(Rewrite).filter(Rewrite.user_id == user.id).count()
            if count > 100:
                # Keep only the newest 100, but never drop saved style examples.
                oldest = (
                    db.query(Rewrite)
                    .filter(Rewrite.user_id == user.id, Rewrite.saved_as_style == False)
                    .order_by(Rewrite.created_at.asc())
                    .first()
                )
                if oldest:
                    db.delete(oldest)
            db.commit()
        except Exception:
            db.rollback()
            rewrite_id = None

    # Save the user's input as a voice sample so the profile builds itself
    # from normal use. The frontend's example texts are not the user's writing.
    _DEMO_PREFIXES = (
        "I wanted to touch base regarding the synergies",
        "It is important to note that effective communication",
        "The implementation of comprehensive frameworks",
        "Hey, I saw your job posting",
        "In today's dynamic and rapidly evolving landscape",
    )
    is_demo_text = any(text.startswith(p) for p in _DEMO_PREFIXES)

    # Collected even when the user has their own samples; voice_context ranks
    # drafts below pasted writing.
    sample_added = False
    learning_on = user is not None and user.voice_learning_enabled is not False
    if learning_on and word_count >= 15 and not is_demo_text:
        try:
            active_profile = (
                db.query(VoiceProfile)
                .filter(VoiceProfile.user_id == user.id, VoiceProfile.is_active == True)  # noqa: E712
                .first()
            )
            if not active_profile:
                active_profile = VoiceProfile(user_id=user.id, name="Default", is_active=True)
                db.add(active_profile)
                db.flush()

            auto_count = (
                db.query(VoiceSample)
                .filter(VoiceSample.user_id == user.id, VoiceSample.is_auto_collected == True)  # noqa: E712
                .count()
            )
            if auto_count < AUTO_SAMPLE_CAP:
                # Skip a sample whose first 200 chars match an existing one.
                prefix = text[:200]
                duplicate = (
                    db.query(VoiceSample)
                    .filter(
                        VoiceSample.user_id == user.id,
                        VoiceSample.text.startswith(prefix, autoescape=True),
                    )
                    .first()
                )
                if not duplicate:
                    sample = VoiceSample(
                        user_id=user.id,
                        profile_id=active_profile.id,
                        text=text,
                        word_count=word_count,
                        context="general",
                        is_auto_collected=True,
                    )
                    db.add(sample)
                    db.commit()
                    sample_added = True

                    # The local fingerprint is fast, so refresh it now; the
                    # model-based trait analysis runs in the background.
                    total_samples = (
                        db.query(VoiceSample)
                        .filter(VoiceSample.profile_id == active_profile.id)
                        .count()
                    )
                    if total_samples >= 3:
                        try:
                            voice_context.refresh_fingerprint(db, active_profile)
                        except Exception:
                            db.rollback()
                        background_tasks.add_task(recompute_profile_async, active_profile.id)
        except Exception:
            # Auto-build is best-effort. Never fail the rewrite.
            try:
                db.rollback()
            except Exception:
                pass

    return ParaphraseResponse(
        result=paraphrased,
        daily_remaining=quota["daily_remaining"],
        rewrite_id=rewrite_id,
        voice_score=voice_score,
        voice_breakdown=voice_breakdown,
        tips=tips,
        read=notes.get("read"),
        plan=notes.get("plan"),
        check=_draft_check(text, paraphrased),
        sample_added=sample_added,
    )


# Streamed run. One JSON object per line (application/x-ndjson):
#   {"type": "read" | "plan", "text"}   the agent's notes, once each
#   {"type": "delta", "text"}           the next piece of the rewrite
#   {"type": "restart"}                 discard the text so far (a retry)
#   {"type": "done", ...}               the full ParaphraseResponse
#   {"type": "error", "status", "message"}
# Limits and validation answer before streaming starts, as normal JSON errors.

def _line(event: dict) -> bytes:
    return (json.dumps(event, ensure_ascii=False) + "\n").encode("utf-8")


def _model_events(body: ParaphraseRequest, prep: dict) -> Iterator[dict]:
    text, voice_profile, voice_samples, fingerprint = prep["text"], prep["voice_profile"], prep["voice_samples"], prep["fingerprint"]
    if not settings.anthropic_api_key:
        # No model key (local dev): one-shot, no stream.
        if body.mode == "polish":
            result, tips = ai.polish(text, voice_profile, voice_samples, fingerprint, is_pro=prep["is_pro"])
            notes: dict = {}
        else:
            result, tips, notes = ai.paraphrase(text, body.tone, prep["style_examples"], voice_samples, voice_profile, fingerprint, length=body.length, is_pro=prep["is_pro"], situation=body.situation, instruction=body.instruction, recipient=body.recipient)
        yield {"type": "result", "result": result, "tips": tips, "notes": notes}
        return
    if body.mode == "polish":
        spec = ai.polish_spec(text, voice_profile, voice_samples, is_pro=prep["is_pro"])
        # Polish keeps the user's own punctuation: no cleanup (see ai.polish).
        yield from ai.stream_rewrite(spec, text, "polish")
        return
    spec = ai.paraphrase_spec(text, body.tone, prep["style_examples"], voice_samples, voice_profile, fingerprint, length=body.length, is_pro=prep["is_pro"], situation=body.situation, instruction=body.instruction, recipient=body.recipient)
    yield from ai.stream_rewrite(spec, text, "paraphrase", clean=lambda r: ai._clean_ai_artifacts(r, fingerprint))


@router.post("/stream")
def paraphrase_stream(
    body: ParaphraseRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user),
):
    prep = _prepare(body, request, db, user)
    user_id = user.id if user is not None else None
    # The request session closes before a streamed body finishes (FastAPI
    # 0.106+), so the stream uses its own session on the same database.
    new_session = sessionmaker(bind=db.get_bind(), autocommit=False, autoflush=False)

    def events() -> Iterator[bytes]:
        sdb = new_session()
        try:
            suser = sdb.get(User, user_id) if user_id is not None else None
            refund = lambda: refund_rewrite(sdb, suser, prep["ip"])  # noqa: E731
            final: Optional[dict] = None
            try:
                with model_call(_label(body, prep) + " streamed", refund):
                    try:
                        for event in _model_events(body, prep):
                            if event["type"] == "result":
                                final = event
                            else:
                                yield _line(event)
                    except ai.RewriteFailed:
                        refund()
                        raise HTTPException(status_code=422, detail=REWRITE_FAILED)
            except HTTPException as e:
                message = e.detail if isinstance(e.detail, str) else (e.detail or {}).get("message", "Something went wrong. Try again.")
                yield _line({"type": "error", "status": e.status_code, "message": message})
                return
            if final is None:
                yield _line({"type": "error", "status": 502, "message": "Something went wrong on our side. Try again."})
                return
            response = _finish(body, prep, final["result"], final["tips"], final["notes"] or {}, sdb, suser, background_tasks)
            yield _line({"type": "done", **response.model_dump()})
        finally:
            sdb.close()

    # X-Accel-Buffering stops a proxy like nginx buffering the whole answer.
    return StreamingResponse(events(), media_type="application/x-ndjson", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
