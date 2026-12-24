"""Quantitative voice fingerprint: how someone writes, not what they write.

Pure Python + NLTK, no API calls.
"""
from __future__ import annotations

import math
import re
from collections import Counter

import nltk

_nltk_ready = False


def _ensure_nltk():
    global _nltk_ready
    if _nltk_ready:
        return
    for pkg, path in [
        ("punkt_tab", "tokenizers/punkt_tab"),
        ("averaged_perceptron_tagger_eng", "taggers/averaged_perceptron_tagger_eng"),
    ]:
        try:
            nltk.data.find(path)
        except LookupError:
            nltk.download(pkg, quiet=True)
    _nltk_ready = True


TRANSITION_WORDS = frozenset([
    "however", "therefore", "meanwhile", "consequently", "furthermore",
    "additionally", "moreover", "nevertheless", "nonetheless", "hence",
    "thus", "accordingly", "similarly", "likewise", "conversely",
    "alternatively", "otherwise", "regardless", "instead", "subsequently",
    "specifically", "notably", "essentially", "ultimately", "basically",
    "obviously", "naturally", "fortunately", "unfortunately", "surprisingly",
    "certainly", "clearly", "evidently", "apparently", "generally",
    "typically", "usually", "occasionally", "frequently", "rarely",
])

LATINATE_SUFFIXES = (
    "tion", "sion", "ment", "ence", "ance", "ous", "ious",
    "ive", "ity", "ible", "able", "ual", "ular", "ious",
    "eous", "ical", "ular", "atory", "ory",
)

CONTRACTION_PATTERN = re.compile(
    r"\b\w+(n't|'re|'ll|'ve|'s|'m|'d)\b", re.IGNORECASE
)

BE_FORMS = frozenset(["am", "is", "are", "was", "were", "been", "being", "be"])


def _round1(val: float) -> float:
    return round(val, 1)


def _sentence_stats(sentences: list[list[str]]) -> dict:
    lengths = [len(s) for s in sentences]
    if not lengths:
        return {"mean": 0, "std": 0, "min": 0, "max": 0}
    mean = sum(lengths) / len(lengths)
    variance = sum((x - mean) ** 2 for x in lengths) / len(lengths)
    return {
        "mean": _round1(mean),
        "std": _round1(math.sqrt(variance)),
        "min": min(lengths),
        "max": max(lengths),
    }


def _vocabulary_richness(words: list[str]) -> dict:
    if not words:
        return {"type_token_ratio": 0, "avg_word_length": 0, "unique_word_ratio": 0}
    lower = [w.lower() for w in words]
    unique = set(lower)
    return {
        "type_token_ratio": _round1(len(unique) / len(lower)),
        "avg_word_length": _round1(sum(len(w) for w in words) / len(words)),
        "unique_word_ratio": _round1(len(unique) / len(lower)),
    }


def _punctuation_patterns(raw_text: str, word_count: int) -> dict:
    if word_count == 0:
        return {"comma_per_100w": 0, "semicolon_per_100w": 0, "exclamation_per_100w": 0, "question_per_100w": 0, "dash_per_100w": 0}
    scale = 100 / word_count
    # Em dashes, en dashes and a spaced hyphen used as one (" - ").
    dashes = raw_text.count("\u2014") + raw_text.count("\u2013") + len(re.findall(r"\s-\s", raw_text))
    return {
        "comma_per_100w": _round1(raw_text.count(",") * scale),
        "semicolon_per_100w": _round1(raw_text.count(";") * scale),
        "exclamation_per_100w": _round1(raw_text.count("!") * scale),
        "question_per_100w": _round1(raw_text.count("?") * scale),
        "dash_per_100w": _round1(dashes * scale),
    }


# Email habits: how the user opens and closes ("Hey Sam,", "Cheers").

_GREETING = re.compile(
    r"^(hi|hey|hello|dear|hiya|morning|good morning|good afternoon|greetings)\b[^\n]{0,40}$",
    re.IGNORECASE,
)
_SIGNOFF = re.compile(
    r"^(thanks|thank you|many thanks|thanks so much|thanks again|best|best regards|kind regards|"
    r"warm regards|regards|cheers|all the best|talk soon|speak soon|sincerely|take care|ta|thx)\b[\s,.!]*$",
    re.IGNORECASE,
)


def _lines(text: str) -> list[str]:
    return [ln.strip() for ln in text.strip().splitlines() if ln.strip()]


def _greeting_of(text: str) -> str | None:
    lines = _lines(text)
    if not lines:
        return None
    m = _GREETING.match(lines[0])
    return m.group(1).capitalize() if m else None


def _signoff_of(text: str) -> str | None:
    # The sign-off sits in the last three lines, above a name or title.
    for ln in reversed(_lines(text)[-3:]):
        m = _SIGNOFF.match(ln)
        if m:
            # Keep the user's exact form ("Cheers," vs "Cheers!"), capitalised.
            form = ln.rstrip()
            return form[0].upper() + form[1:]
    return None


def _habit_word(form: str) -> str:
    """"Cheers," and "cheers!" are the same habit."""
    return re.sub(r"[^a-z ]", "", form.lower()).strip()


def _habit(values: list[str | None]) -> str | None:
    """The form the user uses consistently: in 2+ samples and most of those
    that have one at all."""
    seen = [v for v in values if v]
    if len(seen) < 2:
        return None
    counts = Counter(_habit_word(v) for v in seen)
    word, n = counts.most_common(1)[0]
    if n < 2 or n / len(seen) < 0.6:
        return None
    # Report the user's most frequent exact form of that word.
    return Counter(v for v in seen if _habit_word(v) == word).most_common(1)[0][0]


def email_habits(samples: list[str]) -> dict:
    return {
        "greeting": _habit([_greeting_of(s) for s in samples]),
        "signoff": _habit([_signoff_of(s) for s in samples]),
    }


def _formality_indicators(
    raw_text: str, word_count: int,
    tagged_sentences: list[list[tuple[str, str]]],
    sentences: list[list[str]],
) -> dict:
    if word_count == 0:
        return {"passive_voice_pct": 0, "contraction_per_100w": 0, "latinate_ratio": 0}

    # Passive voice: a be-form followed by a past participle.
    passive_count = 0
    for tagged_sent in tagged_sentences:
        for i in range(1, len(tagged_sent)):
            word, tag = tagged_sent[i]
            prev_word, _ = tagged_sent[i - 1]
            if tag == "VBN" and prev_word.lower() in BE_FORMS:
                passive_count += 1
                break

    total_sentences = len(sentences) or 1
    passive_pct = (passive_count / total_sentences) * 100

    contractions = len(CONTRACTION_PATTERN.findall(raw_text))
    contraction_per_100w = (contractions / word_count) * 100

    words_lower = [w.lower() for sent in sentences for w in sent]
    latinate = sum(1 for w in words_lower if len(w) > 4 and w.endswith(LATINATE_SUFFIXES))
    latinate_ratio = latinate / len(words_lower) if words_lower else 0

    return {
        "passive_voice_pct": _round1(passive_pct),
        "contraction_per_100w": _round1(contraction_per_100w),
        "latinate_ratio": _round1(latinate_ratio),
    }


def _paragraph_structure(raw_text: str, sentences: list) -> dict:
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", raw_text) if p.strip()]
    if not paragraphs:
        return {"avg_sentences_per_para": _round1(len(sentences))}
    avg = len(sentences) / len(paragraphs) if paragraphs else 0
    return {"avg_sentences_per_para": _round1(avg)}


def _transition_frequency(words: list[str], word_count: int) -> dict:
    if word_count == 0:
        return {"per_100w": 0}
    lower = [w.lower() for w in words]
    count = sum(1 for w in lower if w in TRANSITION_WORDS)
    return {"per_100w": _round1((count / word_count) * 100)}


def _sentence_opener_patterns(tagged_sentences: list[list[tuple[str, str]]]) -> dict:
    if not tagged_sentences:
        return {"pronoun_pct": 0, "conjunction_pct": 0, "adverb_pct": 0, "article_pct": 0, "other_pct": 0}

    categories = Counter()
    for tagged_sent in tagged_sentences:
        if not tagged_sent:
            continue
        _, tag = tagged_sent[0]
        if tag.startswith("PRP"):
            categories["pronoun"] += 1
        elif tag == "CC":
            categories["conjunction"] += 1
        elif tag.startswith("RB"):
            categories["adverb"] += 1
        elif tag == "DT":
            categories["article"] += 1
        else:
            categories["other"] += 1

    total = sum(categories.values()) or 1
    return {
        "pronoun_pct": _round1((categories["pronoun"] / total) * 100),
        "conjunction_pct": _round1((categories["conjunction"] / total) * 100),
        "adverb_pct": _round1((categories["adverb"] / total) * 100),
        "article_pct": _round1((categories["article"] / total) * 100),
        "other_pct": _round1((categories["other"] / total) * 100),
    }


# Bump when the fingerprint shape changes; older ones are rebuilt on next use.
FINGERPRINT_VERSION = 2


def compute_fingerprint(samples: list[str]) -> dict:
    """Compute a quantitative voice fingerprint from writing samples."""
    _ensure_nltk()

    raw_text = "\n\n".join(s.strip() for s in samples if s.strip())
    if not raw_text:
        return {"version": FINGERPRINT_VERSION, "sample_count": 0, "total_words": 0}

    sent_texts = nltk.sent_tokenize(raw_text)
    sentences = [nltk.word_tokenize(s) for s in sent_texts]
    sentences_words = [[w for w in s if any(c.isalpha() for c in w)] for s in sentences]
    all_words = [w for s in sentences_words for w in s]
    word_count = len(all_words)

    tagged_sentences = [nltk.pos_tag(s) for s in sentences]

    return {
        "version": FINGERPRINT_VERSION,
        "sample_count": len(samples),
        "total_words": word_count,
        "sentence_length": _sentence_stats(sentences_words),
        "vocabulary": _vocabulary_richness(all_words),
        "punctuation": _punctuation_patterns(raw_text, word_count),
        "formality": _formality_indicators(raw_text, word_count, tagged_sentences, sentences_words),
        "paragraph": _paragraph_structure(raw_text, sentences_words),
        "transitions": _transition_frequency(all_words, word_count),
        "sentence_openers": _sentence_opener_patterns(tagged_sentences),
        "habits": email_habits(samples),
    }


def _extract_metrics(fp: dict) -> list[tuple[str, float, float]]:
    """Extract (name, value, tolerance) triples from a fingerprint for comparison.

    Tolerance is the expected range of natural variation for each metric.
    Metrics with wider natural ranges get more generous tolerances.
    """
    if not fp or fp.get("total_words", 0) < 10:
        return []

    metrics = []
    sl = fp.get("sentence_length", {})
    metrics.append(("sent_len_mean", sl.get("mean", 0), 8.0))
    metrics.append(("sent_len_std", sl.get("std", 0), 5.0))

    vocab = fp.get("vocabulary", {})
    metrics.append(("type_token_ratio", vocab.get("type_token_ratio", 0), 0.25))
    metrics.append(("avg_word_length", vocab.get("avg_word_length", 0), 1.0))

    punct = fp.get("punctuation", {})
    metrics.append(("comma_rate", punct.get("comma_per_100w", 0), 3.0))
    metrics.append(("exclamation_rate", punct.get("exclamation_per_100w", 0), 1.0))
    metrics.append(("question_rate", punct.get("question_per_100w", 0), 1.5))

    form = fp.get("formality", {})
    metrics.append(("passive_voice_pct", form.get("passive_voice_pct", 0), 15.0))
    metrics.append(("contraction_rate", form.get("contraction_per_100w", 0), 2.0))
    metrics.append(("latinate_ratio", form.get("latinate_ratio", 0), 0.1))

    trans = fp.get("transitions", {})
    metrics.append(("transition_rate", trans.get("per_100w", 0), 1.5))

    openers = fp.get("sentence_openers", {})
    metrics.append(("opener_pronoun", openers.get("pronoun_pct", 0), 20.0))
    metrics.append(("opener_article", openers.get("article_pct", 0), 15.0))

    return metrics


# Voice match breakdown categories, keyed to metric names from _extract_metrics().
_CATEGORY_METRICS = {
    "rhythm": ["sent_len_mean", "sent_len_std"],
    "vocabulary": ["type_token_ratio", "avg_word_length"],
    "tone": ["comma_rate", "exclamation_rate", "question_rate",
             "passive_voice_pct", "contraction_rate", "latinate_ratio"],
    "structure": ["transition_rate", "opener_pronoun", "opener_article"],
}

_CATEGORY_LABELS = {
    "rhythm": "Sentence rhythm",
    "vocabulary": "Vocabulary",
    "tone": "Tone & formality",
    "structure": "Structure",
    "habits": "Greeting & sign-off",
}

# Below this, per-100-word rates are noise, so a short rewrite gets no score.
MIN_SCORE_WORDS = 40

# A rewrite that opens or closes differently from the user's habit is a
# visible miss, but not a total one.
_HABIT_MISS = 0.2

# A dash rate at or above this means the user writes with dashes on purpose.
DASH_HABIT_PER_100W = 0.3


def uses_dashes(fp: dict | None) -> bool:
    return bool(fp) and (fp.get("punctuation", {}).get("dash_per_100w", 0) or 0) >= DASH_HABIT_PER_100W


def uses_semicolons(fp: dict | None) -> bool:
    return bool(fp) and (fp.get("punctuation", {}).get("semicolon_per_100w", 0) or 0) > 0.5


def score_fingerprint_match(user_fp: dict, rewrite_text: str) -> dict:
    """Score 0-100 how well a rewrite matches a user's stored fingerprint.

    Gaussian similarity per metric with per-metric tolerances. Returns
    {"score": int, "breakdown": [{category, label, score}]}.
    """
    empty = {"score": 0, "breakdown": None}

    if not user_fp or user_fp.get("total_words", 0) < 10:
        return empty

    try:
        rewrite_fp = compute_fingerprint([rewrite_text])
    except Exception:
        return empty

    if rewrite_fp.get("total_words", 0) < MIN_SCORE_WORDS:
        return empty

    user_metrics = _extract_metrics(user_fp)
    rewrite_metrics = _extract_metrics(rewrite_fp)

    if not user_metrics or not rewrite_metrics:
        return empty

    rewrite_lookup = {name: val for name, val, _ in rewrite_metrics}

    metric_scores: dict[str, float] = {}
    for name, user_val, tolerance in user_metrics:
        rewrite_val = rewrite_lookup.get(name)
        if rewrite_val is None:
            continue
        diff = abs(user_val - rewrite_val)
        similarity = math.exp(-(diff ** 2) / (2 * tolerance ** 2))
        metric_scores[name] = similarity

    # Greeting and sign-off: scored only when the user has a habit and the
    # rewrite has one to compare.
    habits = user_fp.get("habits") or {}
    for name, user_form, rewrite_form in (
        ("greeting", habits.get("greeting"), _greeting_of(rewrite_text)),
        ("signoff", habits.get("signoff"), _signoff_of(rewrite_text)),
    ):
        if user_form and rewrite_form:
            same = _habit_word(user_form) == _habit_word(rewrite_form)
            metric_scores[name] = 1.0 if same else _HABIT_MISS

    if not metric_scores:
        return empty

    raw = (sum(metric_scores.values()) / len(metric_scores)) * 100
    curved = math.sqrt(raw / 100) * 100
    overall = max(0, min(100, round(curved)))

    breakdown = []
    categories = dict(_CATEGORY_METRICS)
    if "greeting" in metric_scores or "signoff" in metric_scores:
        categories["habits"] = ["greeting", "signoff"]
    for cat, metric_names in categories.items():
        cat_sims = [metric_scores[m] for m in metric_names if m in metric_scores]
        if cat_sims:
            cat_raw = (sum(cat_sims) / len(cat_sims)) * 100
            cat_curved = math.sqrt(cat_raw / 100) * 100
            cat_score = max(0, min(100, round(cat_curved)))
        else:
            cat_score = 0
        breakdown.append({
            "category": cat,
            "label": _CATEGORY_LABELS[cat],
            "score": cat_score,
        })

    return {"score": overall, "breakdown": breakdown}


def fingerprint_to_prompt(fp: dict) -> str:
    """Convert a fingerprint dict into natural-language writing directives for Claude."""
    if not fp or fp.get("total_words", 0) < 10:
        return ""

    directives = []

    sl = fp.get("sentence_length", {})
    mean = sl.get("mean", 0)
    if mean > 0:
        if mean < 12:
            directives.append(f"Use short, direct sentences (average ~{mean:.0f} words).")
        elif mean < 20:
            directives.append(f"Use moderate-length sentences (average ~{mean:.0f} words).")
        else:
            directives.append(f"Use longer, flowing sentences (average ~{mean:.0f} words).")

    std = sl.get("std", 0)
    if std > 8:
        directives.append("Vary sentence length significantly, mixing very short and long sentences.")
    elif std < 3 and mean > 0:
        directives.append("Keep sentence lengths fairly consistent.")

    vocab = fp.get("vocabulary", {})
    ttr = vocab.get("type_token_ratio", 0)
    if ttr > 0.7:
        directives.append("Use diverse, varied vocabulary. Avoid repeating words.")
    elif ttr < 0.45:
        directives.append("Keep vocabulary simple and repetitive. Reuse key words.")

    awl = vocab.get("avg_word_length", 0)
    if awl > 5.5:
        directives.append("Favor longer, more precise words.")
    elif awl < 4.2:
        directives.append("Use short, common words.")

    punct = fp.get("punctuation", {})
    if punct.get("semicolon_per_100w", 0) > 0.5:
        directives.append("Use semicolons to connect related clauses.")
    if punct.get("exclamation_per_100w", 0) > 0.5:
        directives.append("Use exclamation marks for emphasis.")
    elif punct.get("exclamation_per_100w", 0) == 0:
        directives.append("Avoid exclamation marks.")
    if punct.get("question_per_100w", 0) > 1.0:
        directives.append("Ask rhetorical questions frequently.")

    form = fp.get("formality", {})
    if form.get("contraction_per_100w", 0) > 2.0:
        directives.append("Use contractions freely (it's, you'll, we're, don't).")
    elif form.get("contraction_per_100w", 0) < 0.5:
        directives.append("Avoid contractions. Write out full forms (it is, you will).")

    if form.get("passive_voice_pct", 0) > 15:
        directives.append("Use passive voice where appropriate.")
    elif form.get("passive_voice_pct", 0) < 5:
        directives.append("Prefer active voice.")

    if form.get("latinate_ratio", 0) > 0.15:
        directives.append("Use formal, Latinate vocabulary (implementation, comprehensive, facilitate).")
    elif form.get("latinate_ratio", 0) < 0.05:
        directives.append("Use plain, everyday language. Avoid formal or academic words.")

    openers = fp.get("sentence_openers", {})
    if openers.get("pronoun_pct", 0) > 35:
        directives.append("Start many sentences with pronouns (I, we, you, they).")
    if openers.get("conjunction_pct", 0) > 10:
        directives.append("Start some sentences with conjunctions (And, But, So).")

    trans = fp.get("transitions", {})
    if trans.get("per_100w", 0) > 2.0:
        directives.append("Use transition words frequently (however, therefore, meanwhile).")
    elif trans.get("per_100w", 0) < 0.5:
        directives.append("Minimize transition words. Let ideas flow without explicit connectors.")

    if uses_dashes(fp):
        directives.append("This user writes with dashes. Keep them where they would use one; do not swap them for commas.")

    habits = fp.get("habits") or {}
    if habits.get("greeting"):
        directives.append(
            f"When the text opens with a greeting, use this user's: \"{habits['greeting']} <name>,\". "
            "Do not add a greeting the text does not have."
        )
    if habits.get("signoff"):
        directives.append(
            f"When the text ends with a sign-off, use this user's: \"{habits['signoff']}\". "
            "Do not add a sign-off the text does not have."
        )

    if not directives:
        return ""

    return (
        "\n\nQuantitative voice fingerprint (match these patterns precisely):\n"
        + "\n".join(f"- {d}" for d in directives)
        + "\n"
    )
