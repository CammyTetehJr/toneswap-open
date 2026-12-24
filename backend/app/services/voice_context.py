"""Which of a user's writing reaches the model, and which shapes the fingerprint.

Shared by every voice-aware feature. Samples are ranked by where they came
from, then by length, and cut at sentence boundaries to fit the prompt budget.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Optional

from sqlalchemy.orm import Session

from ..models.models import User, VoiceProfile, VoiceSample
from .fingerprint import FINGERPRINT_VERSION, compute_fingerprint

# Where a sample came from, best evidence of the user's voice first.
WRITTEN = "written"     # pasted, imported or edited by the user
DRAFT = "draft"         # a rewrite input, collected automatically
APPROVED = "approved"   # an AI rewrite the user marked "Sounds like me"
_RANK = {WRITTEN: 0, DRAFT: 1, APPROVED: 2}

# What goes into the prompt.
PROMPT_SAMPLES = 4
PROMPT_SAMPLE_CHARS = 1200
PROMPT_TOTAL_CHARS = 3600

# What the fingerprint and the trait analysis are computed from.
FINGERPRINT_SAMPLES = 20

# Samples that suit an email rewrite. Format tones add their own context.
EMAIL_CONTEXTS = ("email", "general")


def origin(sample: VoiceSample) -> str:
    if sample.is_auto_collected:
        return DRAFT
    if sample.source_rewrite_id is not None:
        return APPROVED
    return WRITTEN


def _ranked(samples: list[VoiceSample]) -> list[VoiceSample]:
    # Origin first, then longer (more of the user's writing), then newer.
    return sorted(
        samples,
        key=lambda s: (_RANK[origin(s)], -(s.word_count or 0), -(s.created_at.timestamp() if s.created_at else 0)),
    )


def trim(text: str, limit: int) -> str:
    """Cut at the last sentence end before `limit`, never mid-word."""
    text = text.strip()
    if len(text) <= limit:
        return text
    head = text[:limit]
    ends = [m.end() for m in re.finditer(r"[.!?](?=\s)|\n", head)]
    if ends and ends[-1] > limit * 0.5:
        return head[: ends[-1]].strip()
    return head.rsplit(" ", 1)[0].strip()


def prompt_samples(samples: list[VoiceSample], contexts: Optional[tuple[str, ...]] = None) -> list[str]:
    """The samples to show the model, best first, within the character budget.

    The AI's own output is left out: it already reaches the prompt as an
    approved before-and-after example, and showing it as "how this user
    writes" would teach the model its own style.
    """
    pool = [s for s in samples if origin(s) != APPROVED and (contexts is None or s.context in contexts)]
    chosen: list[str] = []
    used = 0
    for s in _ranked(pool):
        if len(chosen) >= PROMPT_SAMPLES or used >= PROMPT_TOTAL_CHARS:
            break
        piece = trim(s.text, min(PROMPT_SAMPLE_CHARS, PROMPT_TOTAL_CHARS - used))
        if len(piece.split()) < 15:
            continue
        chosen.append(piece)
        used += len(piece)
    return chosen


def fingerprint_texts(samples: list[VoiceSample]) -> list[str]:
    """The user's own writing, for the fingerprint and the trait analysis.

    Never the AI's output: a fingerprint of model text makes every model
    rewrite score as "sounds like you".
    """
    own = [s for s in samples if origin(s) != APPROVED]
    return [s.text for s in _ranked(own)[:FINGERPRINT_SAMPLES]]


def profile_samples(db: Session, profile_id: int) -> list[VoiceSample]:
    return db.query(VoiceSample).filter(VoiceSample.profile_id == profile_id).all()


def refresh_fingerprint(db: Session, profile: VoiceProfile, samples: Optional[list[VoiceSample]] = None) -> Optional[dict]:
    """Recompute and store the profile's fingerprint from the user's own writing."""
    texts = fingerprint_texts(samples if samples is not None else profile_samples(db, profile.id))
    profile.fingerprint = compute_fingerprint(texts) if texts else None
    db.commit()
    return profile.fingerprint


@dataclass
class VoiceContext:
    profile: Optional[dict] = None
    samples: list[str] = field(default_factory=list)
    fingerprint: Optional[dict] = None


def load(db: Session, user: Optional[User], contexts: Optional[tuple[str, ...]] = EMAIL_CONTEXTS) -> VoiceContext:
    """The active profile's traits, rules, fingerprint and best samples.

    `contexts=None` takes samples of any context. Best-effort: a
    failure returns what was loaded so far, never raises.
    """
    ctx = VoiceContext()
    if user is None:
        return ctx
    try:
        active = (
            db.query(VoiceProfile)
            .filter(VoiceProfile.user_id == user.id, VoiceProfile.is_active == True)  # noqa: E712
            .first()
        )
        if active:
            samples = profile_samples(db, active.id)
            if active.formality or active.writing_rules:
                ctx.profile = {
                    "formality": active.formality,
                    "sentence_rhythm": active.sentence_rhythm,
                    "vocabulary": active.vocabulary,
                    "structure": active.structure,
                    "writing_rules": active.writing_rules,
                }
            fp = active.fingerprint
            # Rebuild fingerprints from an older FINGERPRINT_VERSION (local, fast).
            if samples and (not fp or (fp.get("version") or 1) < FINGERPRINT_VERSION):
                try:
                    fp = refresh_fingerprint(db, active, samples)
                except Exception:
                    db.rollback()
            ctx.fingerprint = fp
            ctx.samples = prompt_samples(samples, contexts)
        else:
            samples = db.query(VoiceSample).filter(VoiceSample.user_id == user.id).all()
            ctx.samples = prompt_samples(samples, contexts)
    except Exception:
        try:
            db.rollback()
        except Exception:
            pass
    return ctx
