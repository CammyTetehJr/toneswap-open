"""Measurable signals of how an email reads, for the email tone checker.

Computed in code, not by the model, so they are free, instant and
deterministic.
"""
from __future__ import annotations

import re

_APOLOGY = re.compile(r"\b(sorry|apologi[sz]e|apologies|my apologies|forgive me)\b", re.IGNORECASE)
_HEDGES = re.compile(
    r"\b(just|i think|i feel like|maybe|perhaps|sort of|kind of|i was wondering|hopefully|"
    r"if (?:that'?s|it'?s) (?:ok|okay|alright)|no worries if not|only if you have time|a bit)\b",
    re.IGNORECASE,
)
_SENTENCE = re.compile(r"[^.!?\n]+[.!?]*")


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE.findall(text) if len(s.split()) >= 2]


def signals(text: str) -> list[dict]:
    """[{key, label, value, note}], in reading order. `note` says why it
    matters when the value is worth attention, else is empty."""
    words = text.split()
    n_words = len(words)
    sentences = _sentences(text)
    avg = round(n_words / len(sentences)) if sentences else n_words
    apologies = len(_APOLOGY.findall(text))
    hedges = len(_HEDGES.findall(text))
    exclaims = text.count("!")

    out = [
        {"key": "length", "label": "Length", "value": f"{n_words} words",
         "note": "Long for an email; a shorter one is easier to read and answer." if n_words > 200 else ""},
        {"key": "sentences", "label": "Average sentence", "value": f"{avg} words",
         "note": "Long sentences make the point harder to find." if avg > 25 else ""},
        {"key": "apologies", "label": "Apologies", "value": str(apologies),
         "note": "More than one apology reads as unsure." if apologies > 1 else ""},
        {"key": "hedges", "label": "Hedges", "value": str(hedges),
         "note": 'Words like "just" and "I was wondering" soften the ask until it is easy to ignore.' if hedges > 2 else ""},
        {"key": "exclamations", "label": "Exclamation marks", "value": str(exclaims),
         "note": "More than one reads as anxious in a work email." if exclaims > 1 else ""},
    ]

    # Where the ask is: a question near the end of a long email gets missed.
    questions = [i for i, s in enumerate(sentences) if s.endswith("?")]
    if not questions:
        ask, note = "No question", ""
    elif len(sentences) >= 4 and questions[0] >= len(sentences) * 0.6:
        ask, note = "Near the end", "The question comes late; leading with it makes it easier to answer."
    else:
        ask, note = "Early", ""
    out.append({"key": "question", "label": "Your question", "value": ask, "note": note})
    return out
