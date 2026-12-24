"""The agent's Check step: did the rewrite keep what the draft said?

Compares the two texts locally, with no model call: names, numbers, dates,
days, links, email addresses, and whether a question survived.

It reports and never blocks: "shorter" can drop a detail on purpose.
"""
from __future__ import annotations

import re
from typing import Optional

MAX_ITEMS = 8

_DAYS = {
    "monday": "monday", "mon": "monday",
    "tuesday": "tuesday", "tue": "tuesday", "tues": "tuesday",
    "wednesday": "wednesday", "wed": "wednesday",
    "thursday": "thursday", "thu": "thursday", "thur": "thursday", "thurs": "thursday",
    "friday": "friday", "fri": "friday",
    # "sat" and "sun" are left out: too often plain words.
    "saturday": "saturday", "sunday": "sunday",
}
_MONTHS = {
    "january": "january", "jan": "january", "february": "february", "feb": "february",
    "march": "march", "april": "april", "apr": "april",
    "june": "june", "jun": "june", "july": "july", "jul": "july",
    "august": "august", "aug": "august", "september": "september", "sep": "september", "sept": "september",
    "october": "october", "oct": "october", "november": "november", "nov": "november",
    "december": "december", "dec": "december",
}
_RELATIVE = {"today", "tomorrow", "tonight", "yesterday"}

# Capitalised words that are not names: greetings, sign-offs and words that
# open a sentence after a comma or a line break.
_NOT_NAMES = {
    "i", "i'm", "i'll", "i've", "i'd", "ok", "okay", "hi", "hey", "hello", "dear", "thanks", "thank", "best",
    "cheers", "regards", "kind", "warm", "sincerely", "yours", "sorry", "please", "also", "and", "but", "so",
    "the", "a", "an", "this", "that", "it", "we", "you", "my", "our", "your", "if", "let", "just", "re", "fyi",
    "asap", "pm", "am", "ps", "p.s", "may",
}

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_URL = re.compile(r"(?:https?://|www\.)[^\s<>()]+", re.IGNORECASE)
# The digits are what must survive; the currency and unit only make the label
# readable ("$1,200", "3pm").
_NUMBER = re.compile(r"(?P<pre>[$€£]?)(?P<num>\d[\d,]*(?:[.:]\d+)?)(?P<unit>\s?(?:am|pm|%|k)\b|%)?", re.IGNORECASE)
_WORD = re.compile(r"[A-Za-z][A-Za-z'&-]*")


def _norm_number(n: str) -> str:
    return n.replace(",", "").rstrip(".:")


def _numbers(text: str) -> dict[str, str]:
    """{normalised: as written}. Emails and links are matched on their own."""
    text = _URL.sub(" ", _EMAIL.sub(" ", text))
    out: dict[str, str] = {}
    for m in _NUMBER.finditer(text):
        # A time keeps its am/pm: "3pm" and the 3 of "March 3" are different facts.
        unit = (m.group("unit") or "").strip().lower()
        key = _norm_number(m.group("num")) + (unit if unit in ("am", "pm") else "")
        if key:
            out.setdefault(key, m.group().strip())
    return out


def _dates(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for m in _WORD.finditer(text):
        w = re.sub(r"'s$", "", m.group().lower())
        if w in _DAYS:
            out.setdefault(_DAYS[w], m.group())
        elif w in _MONTHS:
            out.setdefault(_MONTHS[w], m.group())
        elif w in _RELATIVE:
            out.setdefault(w, m.group())
    # "May" is a month only next to a number ("May 3", "3 May").
    for m in re.finditer(r"\b(?:\d{1,2}(?:st|nd|rd|th)?\s+May|May\s+\d{1,2})\b", text):
        out.setdefault("may", "May")
    return out


def _is_name_word(w: str) -> bool:
    key = w.lower()
    return not (key in _NOT_NAMES or key in _DAYS or key in _MONTHS or key in _RELATIVE)


def _names(text: str) -> dict[str, list[str]]:
    """{"Priya Shah": ["priya", "shah"]}: runs of capitalised words that do
    not open a sentence, plus a short sign-off line ("Sam", "Sam Lee").
    Lower-case drafts simply have none."""
    out: dict[str, list[str]] = {}

    def add(words: list[str]):
        words = [re.sub(r"'s$", "", w) for w in words]
        while words and not _is_name_word(words[0]):
            words = words[1:]
        while words and not _is_name_word(words[-1]):
            words = words[:-1]
        if words:
            out.setdefault(" ".join(words), [w.lower() for w in words])

    for line in text.splitlines():
        words = line.strip().rstrip(",.!").split()
        if 1 <= len(words) <= 2 and all(w[:1].isupper() and w.isalpha() and _is_name_word(w) for w in words):
            add(words)
            continue
        run: list[str] = []
        for m in _WORD.finditer(line):
            w = m.group()
            before = line[: m.start()].rstrip()
            opens = not before or before[-1] in ".!?:;\"("
            gap = line[m.start() - 1: m.start()] if m.start() else ""
            if w[0].isupper() and not opens and (not run or gap == " "):
                run.append(w)
                continue
            if run:
                add(run)
                run = []
        if run:
            add(run)
    return out


def _has_word(text_lower: str, word: str) -> bool:
    return re.search(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", text_lower) is not None


def check(original: str, rewrite: str) -> dict:
    """{"kept": [...], "missing": [...], "question": "kept" | "dropped" | None}.

    Items are shown as the draft wrote them. `question` is None when the
    draft asked nothing.
    """
    kept: list[str] = []
    missing: list[str] = []
    rw_lower = rewrite.lower()

    def mark(found: bool, label: str):
        if label in kept or label in missing:
            return
        (kept if found else missing).append(label)

    for label, words in _names(original).items():
        # "Sam Lee" signed as "Sam" is still Sam: any word of the name counts.
        mark(any(_has_word(rw_lower, w) for w in words), label)

    rw_dates = _dates(rewrite)
    for key, label in _dates(original).items():
        mark(key in rw_dates, label)

    rw_numbers = _numbers(rewrite)
    for key, label in _numbers(original).items():
        mark(key in rw_numbers, label)

    for rx in (_EMAIL, _URL):
        for m in rx.finditer(original):
            item = m.group().rstrip(".,")
            mark(item.lower() in rw_lower, item)

    question: Optional[str] = None
    if "?" in original:
        question = "kept" if "?" in rewrite else "dropped"

    return {"kept": kept[:MAX_ITEMS], "missing": missing[:MAX_ITEMS], "question": question}
