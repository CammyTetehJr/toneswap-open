"""Which tones need Pro, enforced on the server.

Keep PRO_TONES in step with PRO_TONES in frontend/src/lib/tones.ts; a backend
test checks they match.
"""
from __future__ import annotations

from fastapi import HTTPException

# essay_paragraph is deliberately free.
PRO_TONES = {"research_paper", "discussion_post", "prof_email", "thesis_section"}

TONE_LABELS = {
    "research_paper": "Research paper",
    "discussion_post": "Discussion post",
    "prof_email": "Email to professor",
    "thesis_section": "Thesis section",
}


def require_tone_access(tone: str, is_pro: bool) -> None:
    """Raise 403 with code pro_tone when a non-Pro user asks for a Pro tone.

    Call it before check_and_consume so a refused request does not spend
    one of the user's daily rewrites.
    """
    if is_pro or tone not in PRO_TONES:
        return
    label = TONE_LABELS.get(tone, tone)
    raise HTTPException(
        status_code=403,
        detail={"code": "pro_tone", "message": f"{label} is a Pro style. Upgrade to use it, or pick a free style."},
    )
