from __future__ import annotations
import secrets
from datetime import datetime
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..db.database import get_db
from ..models.models import User, VoiceProfile, VoiceSample
from ..services.auth import require_user
from ..services.ai import analyze_voice
from ..services.fingerprint import compute_fingerprint
from ..services.ip import check_voice_analysis_rate_limit, record_voice_analysis
from ..services import voice_context
from ..services.plan import has_pro_access
from ..services.voice_dna import (
    extract_signature_moves,
    compute_baseline,
    pick_distinctive_stat,
    generate_in_voice_paragraph,
)

router = APIRouter(prefix="/api/voice", tags=["voice"])

MIN_WORDS_PER_SAMPLE = 15
MAX_SAMPLES = 5
MIN_SAMPLES = 2
MAX_PROFILES_FREE = 1
MAX_PROFILES_PRO = 3

VoiceContext = Literal["general", "linkedin", "twitter", "email"]


class SamplesRequest(BaseModel):
    samples: list[str]
    context: VoiceContext = "general"


class CreateProfileRequest(BaseModel):
    name: str


class RenameProfileRequest(BaseModel):
    name: str


class WritingRulesRequest(BaseModel):
    writing_rules: str


def _word_count(text: str) -> int:
    return len(text.split())


def _validate_samples(samples: list[str], min_count: int = 1) -> list[str]:
    cleaned = [s.strip() for s in samples if s.strip()]
    if len(cleaned) < min_count:
        raise HTTPException(
            status_code=422,
            detail=f"Please provide at least {min_count} writing sample{'s' if min_count > 1 else ''}.",
        )
    if len(cleaned) > MAX_SAMPLES:
        cleaned = cleaned[:MAX_SAMPLES]
    for i, s in enumerate(cleaned):
        if _word_count(s) < MIN_WORDS_PER_SAMPLE:
            raise HTTPException(
                status_code=422,
                detail=f"Sample {i + 1} is too short. Each sample should be at least {MIN_WORDS_PER_SAMPLE} words.",
            )
    return cleaned


def analysis_user(user: User = Depends(require_user)) -> User:
    """The signed-in user, for a route that reruns the voice analysis. Counts
    toward the hourly limit on those model calls."""
    if not check_voice_analysis_rate_limit(user.id):
        raise HTTPException(
            status_code=429,
            detail="You have updated your voice a lot this hour. Please try again later.",
        )
    record_voice_analysis(user.id)
    return user


def _ensure_default_profile(db: Session, user: User) -> VoiceProfile:
    """Get the active VoiceProfile, creating a Default one if none exists.
    A new Default profile takes over any samples that have no profile."""
    active = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.user_id == user.id, VoiceProfile.is_active == True)
        .first()
    )
    if active:
        return active

    profile = VoiceProfile(user_id=user.id, name="Default", is_active=True)
    db.add(profile)
    db.flush()

    db.query(VoiceSample).filter(
        VoiceSample.user_id == user.id,
        VoiceSample.profile_id == None,  # noqa: E711
    ).update({"profile_id": profile.id})

    db.commit()
    return profile


def _profile_summary(db: Session, p: VoiceProfile) -> dict:
    sample_count = db.query(VoiceSample).filter(VoiceSample.profile_id == p.id).count()
    return {
        "id": p.id,
        "name": p.name,
        "is_active": p.is_active,
        "sample_count": sample_count,
        "has_analysis": bool(p.formality),
    }


def _recompute_profile(db: Session, profile: VoiceProfile, sample_texts: list[str] | None = None) -> None:
    """Re-analyze voice traits and recompute the fingerprint for a profile.

    Without `sample_texts`, uses the user's own writing as chosen by
    services/voice_context.py, never the AI's output.
    """
    if sample_texts is None:
        sample_texts = voice_context.fingerprint_texts(voice_context.profile_samples(db, profile.id))
    if not sample_texts:
        profile.formality = None
        profile.sentence_rhythm = None
        profile.vocabulary = None
        profile.structure = None
        profile.summary = None
        profile.fingerprint = None
        db.commit()
        return

    try:
        profile.fingerprint = compute_fingerprint(sample_texts)
    except Exception:
        pass

    try:
        profile_data = analyze_voice(sample_texts)
        profile.formality = profile_data.get("formality")
        profile.sentence_rhythm = profile_data.get("sentence_rhythm")
        profile.vocabulary = profile_data.get("vocabulary")
        profile.structure = profile_data.get("structure")
        profile.summary = profile_data.get("summary")
        profile.updated_at = datetime.utcnow()
        db.commit()
    except Exception:
        db.rollback()


@router.get("/profiles")
def list_profiles(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    _ensure_default_profile(db, user)
    profiles = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.user_id == user.id)
        .order_by(VoiceProfile.created_at)
        .all()
    )
    return [_profile_summary(db, p) for p in profiles]


@router.post("/profiles")
def create_profile(
    body: CreateProfileRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    is_pro = has_pro_access(user)
    max_profiles = MAX_PROFILES_PRO if is_pro else MAX_PROFILES_FREE
    existing_count = db.query(VoiceProfile).filter(VoiceProfile.user_id == user.id).count()

    if existing_count == 0:
        _ensure_default_profile(db, user)
        existing_count = 1

    if existing_count >= max_profiles:
        detail = (
            "Upgrade to Pro to create up to 3 voice profiles."
            if not is_pro
            else "You have reached the maximum of 3 voice profiles."
        )
        raise HTTPException(status_code=403, detail=detail)

    name = body.name.strip()[:64] or "Untitled"
    profile = VoiceProfile(user_id=user.id, name=name, is_active=False)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return _profile_summary(db, profile)


@router.post("/profiles/{profile_id}/activate", status_code=204)
def activate_profile(
    profile_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    profile = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.id == profile_id, VoiceProfile.user_id == user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    db.query(VoiceProfile).filter(VoiceProfile.user_id == user.id).update({"is_active": False})
    profile.is_active = True
    db.commit()
    return Response(status_code=204)


@router.patch("/profiles/{profile_id}")
def rename_profile(
    profile_id: int,
    body: RenameProfileRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    profile = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.id == profile_id, VoiceProfile.user_id == user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    profile.name = body.name.strip()[:64] or "Untitled"
    db.commit()
    return {"id": profile.id, "name": profile.name}


@router.delete("/profiles/{profile_id}", status_code=204)
def delete_profile(
    profile_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    profile = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.id == profile_id, VoiceProfile.user_id == user.id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    total = db.query(VoiceProfile).filter(VoiceProfile.user_id == user.id).count()
    if total <= 1:
        raise HTTPException(status_code=400, detail="Cannot delete your only voice profile.")

    was_active = profile.is_active

    db.query(VoiceSample).filter(VoiceSample.profile_id == profile_id).delete()
    db.delete(profile)
    db.flush()

    if was_active:
        remaining = (
            db.query(VoiceProfile)
            .filter(VoiceProfile.user_id == user.id)
            .order_by(VoiceProfile.created_at.desc())
            .first()
        )
        if remaining:
            remaining.is_active = True

    db.commit()
    return Response(status_code=204)


@router.get("/profile")
def get_profile(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    active = _ensure_default_profile(db, user)

    all_profiles = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.user_id == user.id)
        .order_by(VoiceProfile.created_at)
        .all()
    )

    # Auto-collected samples feed the fingerprint but are not shown to the user.
    samples = (
        db.query(VoiceSample)
        .filter(
            VoiceSample.profile_id == active.id,
            VoiceSample.is_auto_collected == False,  # noqa: E712
        )
        .order_by(VoiceSample.created_at.desc())
        .all()
    )

    return {
        "profiles": [_profile_summary(db, p) for p in all_profiles],
        "profile": {
            "formality": active.formality,
            "sentence_rhythm": active.sentence_rhythm,
            "vocabulary": active.vocabulary,
            "structure": active.structure,
            "summary": active.summary,
        } if active.formality else None,
        "fingerprint": active.fingerprint,
        "writing_rules": active.writing_rules,
        "sample_count": len(samples),
        "samples": [
            {
                "id": s.id,
                "text": s.text,
                "word_count": s.word_count,
                "context": s.context,
                "created_at": s.created_at.isoformat(),
            }
            for s in samples
        ],
    }


@router.patch("/profile/rules")
def update_writing_rules(
    body: WritingRulesRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    active = db.query(VoiceProfile).filter(
        VoiceProfile.user_id == user.id,
        VoiceProfile.is_active == True,
    ).first()
    if not active:
        raise HTTPException(status_code=404, detail="No active voice profile")

    rules = body.writing_rules.strip()[:8000] or None
    active.writing_rules = rules
    db.commit()
    return {"writing_rules": active.writing_rules}


@router.post("/onboarding")
def submit_onboarding(
    body: SamplesRequest,
    db: Session = Depends(get_db),
    user: User = Depends(analysis_user),
):
    samples = _validate_samples(body.samples, min_count=MIN_SAMPLES)
    active = _ensure_default_profile(db, user)

    for text in samples:
        sample = VoiceSample(
            user_id=user.id,
            profile_id=active.id,
            text=text,
            word_count=_word_count(text),
            context="general",
        )
        db.add(sample)
    user.voice_onboarding_completed = True
    db.commit()

    _recompute_profile(db, active)

    return {
        "formality": active.formality,
        "sentence_rhythm": active.sentence_rhythm,
        "vocabulary": active.vocabulary,
        "structure": active.structure,
        "summary": active.summary,
    }


@router.post("/skip", status_code=204)
def skip_onboarding(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    user.voice_onboarding_completed = True
    db.commit()
    return Response(status_code=204)


@router.post("/samples")
def add_samples(
    body: SamplesRequest,
    db: Session = Depends(get_db),
    user: User = Depends(analysis_user),
):
    samples = _validate_samples(body.samples)
    active = _ensure_default_profile(db, user)

    for text in samples:
        sample = VoiceSample(
            user_id=user.id,
            profile_id=active.id,
            text=text,
            word_count=_word_count(text),
            context=body.context,
        )
        db.add(sample)
    db.commit()

    all_samples = (
        db.query(VoiceSample)
        .filter(VoiceSample.profile_id == active.id)
        .order_by(VoiceSample.created_at.desc())
        .all()
    )
    total = len(all_samples)

    _recompute_profile(db, active)

    return {"added": len(samples), "total": total}


MAX_IMPORT_CHUNKS = 10


class ImportRequest(BaseModel):
    text: str


@router.post("/import")
def import_samples(
    body: ImportRequest,
    db: Session = Depends(get_db),
    user: User = Depends(analysis_user),
):
    """Bulk import: paste multiple writing samples separated by blank lines."""
    raw_chunks = [c.strip() for c in body.text.split("\n\n") if c.strip()]
    valid_chunks = [c for c in raw_chunks if _word_count(c) >= MIN_WORDS_PER_SAMPLE]

    if not valid_chunks:
        raise HTTPException(
            status_code=422,
            detail=f"No valid samples found. Each block must be at least {MIN_WORDS_PER_SAMPLE} words. Separate samples with a blank line.",
        )

    chunks = valid_chunks[:MAX_IMPORT_CHUNKS]
    skipped = len(raw_chunks) - len(valid_chunks)

    active = _ensure_default_profile(db, user)

    for text in chunks:
        sample = VoiceSample(
            user_id=user.id,
            profile_id=active.id,
            text=text,
            word_count=_word_count(text),
            context="general",
        )
        db.add(sample)
    db.commit()

    all_samples = (
        db.query(VoiceSample)
        .filter(VoiceSample.profile_id == active.id)
        .order_by(VoiceSample.created_at.desc())
        .all()
    )
    total = len(all_samples)

    _recompute_profile(db, active)

    return {"added": len(chunks), "total": total, "skipped": skipped}


class UpdateSampleRequest(BaseModel):
    text: str


@router.patch("/samples/{sample_id}")
def update_sample(
    sample_id: int,
    body: UpdateSampleRequest,
    db: Session = Depends(get_db),
    user: User = Depends(analysis_user),
):
    sample = (
        db.query(VoiceSample)
        .filter(VoiceSample.id == sample_id, VoiceSample.user_id == user.id)
        .first()
    )
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    text = body.text.strip()
    if _word_count(text) < MIN_WORDS_PER_SAMPLE:
        raise HTTPException(
            status_code=422,
            detail=f"Sample must be at least {MIN_WORDS_PER_SAMPLE} words.",
        )

    sample.text = text
    sample.word_count = _word_count(text)
    db.commit()

    profile_id = sample.profile_id
    if profile_id:
        profile = (
            db.query(VoiceProfile)
            .filter(VoiceProfile.id == profile_id, VoiceProfile.user_id == user.id)
            .first()
        )
        if profile:
            _recompute_profile(db, profile)

    return {"id": sample.id, "text": sample.text, "word_count": sample.word_count}


@router.delete("/samples/{sample_id}", status_code=204)
def delete_sample(
    sample_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(analysis_user),
):
    sample = (
        db.query(VoiceSample)
        .filter(VoiceSample.id == sample_id, VoiceSample.user_id == user.id)
        .first()
    )
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    profile_id = sample.profile_id
    db.delete(sample)
    db.commit()

    if profile_id:
        profile = (
            db.query(VoiceProfile)
            .filter(VoiceProfile.id == profile_id, VoiceProfile.user_id == user.id)
            .first()
        )
        if profile:
            _recompute_profile(db, profile)

    return Response(status_code=204)


def _profile_sample_texts(db: Session, profile_id: int, limit: int = 5) -> list[str]:
    """Sample texts the user added themselves, for the public share page.

    Auto-collected drafts are excluded: the user never chose to share them.
    """
    rows = (
        db.query(VoiceSample)
        .filter(
            VoiceSample.profile_id == profile_id,
            VoiceSample.is_auto_collected == False,  # noqa: E712
        )
        .order_by(VoiceSample.created_at.desc())
        .limit(limit)
        .all()
    )
    return [r.text for r in rows]


def _voice_profile_to_dict(p: VoiceProfile) -> dict:
    return {
        "formality": p.formality,
        "sentence_rhythm": p.sentence_rhythm,
        "vocabulary": p.vocabulary,
        "structure": p.structure,
        "summary": p.summary,
        "writing_rules": p.writing_rules,
    }


@router.post("/share/enable")
def enable_voice_share(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Turn on public sharing for the active voice profile. Pro only, idempotent.

    Caches the in-voice paragraph so the public page makes no model call.
    """
    if not has_pro_access(user):
        raise HTTPException(
            status_code=403,
            detail="Voice DNA sharing is a Pro feature. Upgrade to publish your voice profile.",
        )

    active = _ensure_default_profile(db, user)
    if not active.fingerprint or active.fingerprint.get("total_words", 0) < 30:
        raise HTTPException(
            status_code=400,
            detail="Add at least 2 writing samples (30+ words total) before publishing a voice profile.",
        )

    if not active.share_token:
        active.share_token = secrets.token_urlsafe(16)

    if not active.in_voice_paragraph:
        samples = _profile_sample_texts(db, active.id, limit=5)
        paragraph = generate_in_voice_paragraph(
            _voice_profile_to_dict(active),
            active.fingerprint,
            samples,
        )
        if paragraph:
            active.in_voice_paragraph = paragraph

    db.commit()
    return {
        "share_token": active.share_token,
        "share_url": f"/voice/share/{active.share_token}",
    }


@router.post("/share/disable", status_code=204)
def disable_voice_share(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Turn off public sharing. The cached paragraph is kept for re-enabling."""
    active = _ensure_default_profile(db, user)
    active.share_token = None
    db.commit()
    return Response(status_code=204)


@router.post("/share/rotate")
def rotate_voice_share(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Invalidate the current share link and issue a new one."""
    if not has_pro_access(user):
        raise HTTPException(status_code=403, detail="Voice DNA sharing is a Pro feature.")
    active = _ensure_default_profile(db, user)
    active.share_token = secrets.token_urlsafe(16)
    db.commit()
    return {
        "share_token": active.share_token,
        "share_url": f"/voice/share/{active.share_token}",
    }


@router.post("/share/regenerate-paragraph")
def regenerate_voice_paragraph(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Regenerate the in-voice paragraph for the active profile. Pro only."""
    if not has_pro_access(user):
        raise HTTPException(status_code=403, detail="Voice DNA sharing is a Pro feature.")
    active = _ensure_default_profile(db, user)
    samples = _profile_sample_texts(db, active.id, limit=5)
    paragraph = generate_in_voice_paragraph(
        _voice_profile_to_dict(active),
        active.fingerprint,
        samples,
    )
    if not paragraph:
        raise HTTPException(
            status_code=400,
            detail="Could not regenerate. Add more writing samples and try again.",
        )
    active.in_voice_paragraph = paragraph
    db.commit()
    return {"in_voice_paragraph": paragraph}


@router.get("/share/status")
def get_voice_share_status(
    db: Session = Depends(get_db),
    user: User = Depends(require_user),
):
    """Status of the current user's voice sharing."""
    active = _ensure_default_profile(db, user)
    return {
        "enabled": bool(active.share_token),
        "share_token": active.share_token,
        "share_url": f"/voice/share/{active.share_token}" if active.share_token else None,
        "has_paragraph": bool(active.in_voice_paragraph),
        "is_pro": has_pro_access(user),
    }


@router.get("/share/{share_token}")
def get_public_voice_dna(share_token: str, db: Session = Depends(get_db)):
    """Public, no auth: everything the Voice DNA page needs.

    Access requires the unguessable share_token. Auto-collected samples are
    never exposed.
    """
    profile = (
        db.query(VoiceProfile)
        .filter(VoiceProfile.share_token == share_token)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Voice profile not found")

    samples = _profile_sample_texts(db, profile.id, limit=10)
    signature_moves = extract_signature_moves(samples, top_n=5)
    baseline = compute_baseline(db)
    fingerprint = profile.fingerprint or {}
    distinctive = pick_distinctive_stat(fingerprint, baseline)

    return {
        "snapshot_at": profile.updated_at.isoformat() if profile.updated_at else None,
        "sample_count": len(samples),
        "fingerprint": fingerprint,
        "baseline": baseline,
        "distinctive_stat": distinctive,
        "signature_moves": signature_moves,
        "in_voice_paragraph": profile.in_voice_paragraph or "",
        "summary": profile.summary,
    }
