"""Data for the public Voice DNA share page (/voice/share/:token).

Signature moves, a baseline across users, the most distinctive stat, and a
short paragraph generated in the user's voice.
"""
from __future__ import annotations

import re
from collections import Counter
from typing import Any

from sqlalchemy.orm import Session

from ..models.models import VoiceProfile
from .ai import compose


# Deliberately blunt: better to miss a word than surface "the" as a signature.
_STOPWORDS = frozenset([
    "the", "a", "an", "and", "or", "but", "if", "so", "as", "of", "at",
    "by", "for", "in", "on", "to", "up", "with", "from", "into", "about",
    "over", "under", "after", "before", "this", "that", "these", "those",
    "is", "am", "are", "was", "were", "be", "been", "being", "have", "has",
    "had", "do", "does", "did", "will", "would", "shall", "should", "can",
    "could", "may", "might", "must", "i", "you", "he", "she", "it", "we",
    "they", "me", "him", "her", "us", "them", "my", "your", "his", "its",
    "our", "their", "mine", "yours", "hers", "ours", "theirs", "myself",
    "yourself", "himself", "herself", "itself", "ourselves", "themselves",
    "what", "which", "who", "whom", "whose", "where", "when", "why", "how",
    "all", "any", "both", "each", "few", "more", "most", "other", "some",
    "such", "no", "not", "only", "own", "same", "than", "too", "very",
    "just", "also", "here", "there", "then", "now", "one", "two", "three",
    "get", "got", "go", "going", "went", "come", "came", "said", "say",
    "see", "saw", "seen", "make", "made", "take", "took", "taken", "know",
    "knew", "known", "think", "thought", "want", "wanted", "need", "use",
    "used", "work", "feel", "felt", "look", "looked", "seem", "seemed",
    "like", "liked", "well", "much", "many", "lot", "really", "even",
    "still", "way", "time", "day", "year", "thing", "things", "people",
    "yes", "no", "ok", "okay", "hi", "hey", "hello",
])


def _tokenize(text: str) -> list[str]:
    """Lowercase word tokens, stripped of trailing punctuation."""
    return [m.group(0).lower() for m in re.finditer(r"[a-zA-Z][a-zA-Z'\-]*[a-zA-Z]|[a-zA-Z]", text)]


def _bigrams(tokens: list[str]) -> list[tuple[str, str]]:
    return list(zip(tokens, tokens[1:]))


def extract_signature_moves(samples: list[str], top_n: int = 5) -> list[dict]:
    """Find words/phrases the user reaches for across multiple samples.

    Only items found in 2+ different samples qualify, so one-off vocabulary
    from a single (possibly private) sample never leaks onto the public page.

    Returns up to top_n dicts shaped like:
        {"text": "honestly", "samples": 3, "occurrences": 8, "type": "word"}
    """
    if not samples or len(samples) < 2:
        return []

    cleaned = [s.strip() for s in samples if s.strip()]
    if len(cleaned) < 2:
        return []

    per_sample_words: list[set[str]] = []
    per_sample_bigrams: list[set[tuple[str, str]]] = []
    word_counts: Counter[str] = Counter()
    bigram_counts: Counter[tuple[str, str]] = Counter()

    for sample in cleaned:
        tokens = _tokenize(sample)
        words_seen: set[str] = set()
        bigrams_seen: set[tuple[str, str]] = set()
        for w in tokens:
            if len(w) < 3:
                continue
            if w in _STOPWORDS:
                continue
            word_counts[w] += 1
            words_seen.add(w)
        for bg in _bigrams(tokens):
            if all(t in _STOPWORDS for t in bg) or any(len(t) < 2 for t in bg):
                continue
            bigram_counts[bg] += 1
            bigrams_seen.add(bg)
        per_sample_words.append(words_seen)
        per_sample_bigrams.append(bigrams_seen)

    def samples_containing_word(w: str) -> int:
        return sum(1 for sw in per_sample_words if w in sw)

    def samples_containing_bigram(bg: tuple[str, str]) -> int:
        return sum(1 for sb in per_sample_bigrams if bg in sb)

    candidates: list[dict] = []
    for w, cnt in word_counts.items():
        n_samples = samples_containing_word(w)
        if n_samples >= 2:
            candidates.append({
                "text": w,
                "occurrences": cnt,
                "samples": n_samples,
                "type": "word",
                "_score": (n_samples * 10) + cnt,
            })

    for bg, cnt in bigram_counts.items():
        n_samples = samples_containing_bigram(bg)
        if n_samples >= 2:
            candidates.append({
                "text": f"{bg[0]} {bg[1]}",
                "occurrences": cnt,
                "samples": n_samples,
                "type": "phrase",
                # Phrases are stronger evidence of style than single words.
                "_score": (n_samples * 10) + cnt + 2,
            })

    candidates.sort(key=lambda c: c["_score"], reverse=True)
    return [{k: v for k, v in c.items() if not k.startswith("_")} for c in candidates[:top_n]]


# Rough English-prose averages, used until there are enough profiles to aggregate.
_FALLBACK_BASELINE = {
    "sentence_length_mean": 18.0,
    "type_token_ratio": 0.55,
    "avg_word_length": 4.6,
    "passive_voice_pct": 10.0,
    "contraction_per_100w": 1.2,
    "latinate_ratio": 0.09,
    "comma_per_100w": 6.5,
    "source": "fallback",
    "sample_profiles": 0,
}


def compute_baseline(db: Session) -> dict:
    """Average fingerprint metrics across voice profiles, or fallback defaults
    when there are too few profiles."""
    profiles = (
        db.query(VoiceProfile.fingerprint)
        .filter(VoiceProfile.fingerprint.isnot(None))
        .all()
    )

    fingerprints: list[dict] = []
    for row in profiles:
        fp = row[0]
        if isinstance(fp, dict) and fp.get("total_words", 0) >= 30:
            fingerprints.append(fp)

    if len(fingerprints) < 5:
        return dict(_FALLBACK_BASELINE)

    def _avg(path: list[str]) -> float:
        vals = []
        for fp in fingerprints:
            cursor: Any = fp
            for key in path:
                if not isinstance(cursor, dict):
                    cursor = None
                    break
                cursor = cursor.get(key)
            if isinstance(cursor, (int, float)):
                vals.append(float(cursor))
        return round(sum(vals) / len(vals), 2) if vals else 0.0

    return {
        "sentence_length_mean": _avg(["sentence_length", "mean"]),
        "type_token_ratio": _avg(["vocabulary", "type_token_ratio"]),
        "avg_word_length": _avg(["vocabulary", "avg_word_length"]),
        "passive_voice_pct": _avg(["formality", "passive_voice_pct"]),
        "contraction_per_100w": _avg(["formality", "contraction_per_100w"]),
        "latinate_ratio": _avg(["formality", "latinate_ratio"]),
        "comma_per_100w": _avg(["punctuation", "comma_per_100w"]),
        "source": "aggregated",
        "sample_profiles": len(fingerprints),
    }



def pick_distinctive_stat(fingerprint: dict, baseline: dict) -> dict | None:
    """Pick the metric that deviates most from the baseline, for the page headline.

    Returns {"label", "value", "metric"}, or None when nothing stands out.
    """
    if not fingerprint or fingerprint.get("total_words", 0) < 30:
        return None

    sl = fingerprint.get("sentence_length", {})
    vocab = fingerprint.get("vocabulary", {})
    form = fingerprint.get("formality", {})

    candidates: list[dict] = []

    user_sl = sl.get("mean", 0)
    base_sl = baseline.get("sentence_length_mean", 18.0) or 18.0
    if user_sl and abs(user_sl - base_sl) / base_sl > 0.12:
        direction = "shorter" if user_sl < base_sl else "longer"
        candidates.append({
            "deviation": abs(user_sl - base_sl) / base_sl,
            "label": "Rhythm",
            "value": f"Your sentences run {direction} than most: {user_sl:.0f} words on average, vs. {base_sl:.0f} across ToneSwap.",
            "metric": "sentence_length",
        })

    user_ttr = vocab.get("type_token_ratio", 0)
    base_ttr = baseline.get("type_token_ratio", 0.55) or 0.55
    if user_ttr and abs(user_ttr - base_ttr) / base_ttr > 0.10:
        pct_diff = ((user_ttr - base_ttr) / base_ttr) * 100
        direction = "wider" if pct_diff > 0 else "tighter"
        candidates.append({
            "deviation": abs(pct_diff) / 100,
            "label": "Vocabulary",
            "value": f"Your vocabulary is {abs(pct_diff):.0f}% {direction} than the ToneSwap average.",
            "metric": "vocabulary",
        })

    user_pv = form.get("passive_voice_pct", 0)
    base_pv = baseline.get("passive_voice_pct", 10.0) or 10.0
    if user_pv is not None and abs(user_pv - base_pv) > 5:
        if user_pv < base_pv - 5:
            candidates.append({
                "deviation": (base_pv - user_pv) / max(base_pv, 1),
                "label": "Voice",
                "value": f"You write in active voice {(1 - user_pv/100) * 100:.0f}% of the time, sharper than most.",
                "metric": "active_voice",
            })
        else:
            candidates.append({
                "deviation": (user_pv - base_pv) / max(base_pv, 1),
                "label": "Voice",
                "value": f"Passive voice shows up in {user_pv:.0f}% of your sentences, more often than most writers.",
                "metric": "passive_voice",
            })

    user_cont = form.get("contraction_per_100w")
    base_cont = baseline.get("contraction_per_100w", 1.2) or 1.2
    if user_cont is not None and abs(user_cont - base_cont) > 0.8:
        if user_cont > base_cont:
            candidates.append({
                "deviation": (user_cont - base_cont) / max(base_cont, 0.5),
                "label": "Tone",
                "value": f"You contract freely: {user_cont:.1f} contractions per 100 words.",
                "metric": "contractions_high",
            })
        else:
            candidates.append({
                "deviation": (base_cont - user_cont) / max(base_cont, 0.5),
                "label": "Tone",
                "value": f"You almost never contract: {user_cont:.1f} contractions per 100 words, formal by default.",
                "metric": "contractions_low",
            })

    if not candidates:
        return None

    candidates.sort(key=lambda c: c["deviation"], reverse=True)
    top = candidates[0]
    return {"label": top["label"], "value": top["value"], "metric": top["metric"]}


# The same prompt for every user, so share pages are comparable.
IN_VOICE_PROMPT = "Write a short paragraph (3 to 4 sentences) about a Sunday afternoon."


def generate_in_voice_paragraph(
    voice_profile_dict: dict | None,
    fingerprint: dict | None,
    samples: list[str] | None,
) -> str:
    """Generate the canned paragraph in the user's voice.

    Never raises: returns "" when the call fails or there is too little data.
    """
    if not fingerprint or fingerprint.get("total_words", 0) < 30:
        return ""

    try:
        result = compose(
            prompt=IN_VOICE_PROMPT,
            voice_samples=samples or [],
            voice_profile=voice_profile_dict,
            fingerprint=fingerprint,
        )
        return (result or "").strip()
    except Exception:
        return ""
