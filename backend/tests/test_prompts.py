import pytest

from app.services import ai

DASH = "\u2014"


def test_rewrites_lose_their_dashes():
    cleaned = ai._clean_ai_artifacts(f"He turned{DASH}slowly{DASH}and smiled.")
    assert cleaned == "He turned, slowly, and smiled."
    assert "NEVER use em dashes" in ai._punctuation_rules_for()


def test_tone_descriptions_use_no_dashes():
    assert not any(DASH in d for d in ai.TONE_DESCRIPTIONS.values())


@pytest.mark.parametrize(
    "length, expected",
    [
        (
            "shorter",
            ["100 words", "between 64 and 82", "around 75", "Do NOT exceed 82"],
        ),
        (
            "longer",
            ["100 words", "between 117 and 150", "around 130", "Do NOT fall below 117"],
        ),
    ],
)
def test_length_directive_targets_a_word_range(length, expected):
    directive = ai._length_directive_paraphrase(length, " ".join(["word"] * 100))
    for part in expected:
        assert part in directive


@pytest.mark.parametrize(
    "length, text",
    [
        ("same", "any text here at all"),
        (None, "any text here at all"),
        ("", "any text here at all"),
        ("shorter", "too short"),
        ("longer", "a b c d"),
    ],
)
def test_no_length_directive(length, text):
    assert ai._length_directive_paraphrase(length, text) == ""


@pytest.mark.parametrize("text", ["hello world", "", None])
def test_no_freeze_directive_without_brackets(text):
    assert ai._freeze_directive(text) == ""


def test_bracketed_phrases_are_frozen():
    directive = ai._freeze_directive("[Smith, 2024] found [p < 0.05] in [language].")
    assert '"Smith, 2024", "p < 0.05", "language"' in directive


@pytest.mark.parametrize(
    "raw, rewrite, tips",
    [
        (
            "<rewrite>Body.</rewrite><tip>Cut filler.</tip><tip>Split it.</tip>",
            "Body.",
            ["Cut filler.", "Split it."],
        ),
        ("Plain output, no tags.", "Plain output, no tags.", None),
        ("<rewrite>Only a rewrite.</rewrite>", "Only a rewrite.", None),
        ("<rewrite>Line one.\nLine two.</rewrite>", "Line one.\nLine two.", None),
        (
            "<read>Fine.</read><plan>Keep it.</plan>Just the text.",
            "Just the text.",
            None,
        ),
        (
            f"<rewrite>B.</rewrite><tip>Changed foo {DASH} to bar.</tip>",
            "B.",
            ["Changed foo, to bar."],
        ),
    ],
)
def test_parse_rewrite_and_tips(raw, rewrite, tips):
    assert ai._parse_rewrite_and_tips(raw) == (rewrite, tips)


def test_at_most_three_tips():
    raw = "<rewrite>Body.</rewrite>" + "".join(f"<tip>Tip {i}.</tip>" for i in range(6))
    assert ai._parse_rewrite_and_tips(raw)[1] == ["Tip 0.", "Tip 1.", "Tip 2."]


def test_parse_notes():
    raw = f"<read>Polite {DASH} but buried.</read><plan>Lead with the ask.</plan>"
    assert ai._parse_notes(raw) == {
        "read": "Polite, but buried.",
        "plan": "Lead with the ask.",
    }
    assert ai._parse_notes("<rewrite>x</rewrite>") == {}


@pytest.mark.parametrize(
    "is_pro, samples, voice_aware",
    [
        (True, ["I write like this."], True),
        (False, ["I write like this."], False),
        (True, [], False),
    ],
)
def test_polish_respects_voice_only_for_pro_with_samples(is_pro, samples, voice_aware):
    spec = ai.polish_spec("teh draft", voice_samples=samples, is_pro=is_pro)
    assert ("VOICE-AWARE" in spec["system"]) == voice_aware


@pytest.mark.parametrize("situation", ai.SITUATIONS)
def test_situation_guide_reaches_the_model(claude, situation):
    claude.reply = "<rewrite>Rewritten.</rewrite>"
    ai.paraphrase("hey can we move the call", "professional", situation=situation)
    label, guide = ai.SITUATIONS[situation]
    system = claude.calls[-1]["system"]
    assert f"Situation: {label}. {guide}" in system
    assert "Do not invent names, dates, reasons, numbers, or offers" in system


@pytest.mark.parametrize(
    "option, value, line",
    [
        (
            "instruction",
            "say no politely",
            "extra instruction for this rewrite: say no",
        ),
        ("recipient", "manager", "The reader is the writer's manager"),
    ],
)
def test_options_reach_the_model_only_when_given(claude, option, value, line):
    claude.reply = "<rewrite>Rewritten.</rewrite>"
    ai.paraphrase("can we move the call", "casual", **{option: value})
    ai.paraphrase("can we move the call", "casual")
    assert line in claude.calls[0]["system"]
    assert line not in claude.calls[1]["system"]
    assert "Situation:" not in claude.calls[1]["system"]


def test_compose_writes_in_the_users_voice(claude):
    claude.reply = f"Sunday was slow{DASH}and good."
    profile = {"formality": "casual and direct"}
    assert (
        ai.compose("Write about Sunday.", voice_profile=profile)
        == "Sunday was slow, and good."
    )
    assert "Formality: casual and direct" in claude.calls[0]["system"]
    assert claude.calls[0]["model"] == ai.settings.default_model


def test_compose_without_an_api_key_writes_nothing():
    assert ai.compose("Write about Sunday.") == ""


def test_voice_analysis_uses_the_default_model(claude):
    claude.reply = '{"formality": "plain"}'
    assert ai.analyze_voice(["A sample of my writing."]) == {"formality": "plain"}
    assert claude.calls[0]["model"] == ai.settings.default_model
