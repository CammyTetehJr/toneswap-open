import anthropic
import httpx
import pytest

from app.services import ai, ip, tone_signals

DASH = "\u2014"
EMAIL = (
    "Hi Dana,\n\nI'm so sorry to bother you again, and sorry for the long email. "
    "I just wanted to check in, I was wondering if there is any update on the role "
    "at all? I know you are busy, so no worries if not!! I interviewed last Tuesday "
    "and I'm still really excited about it. Thanks so much in advance.\n\nSam"
)
SHORT = "Can we move the call to Friday please?"
ANSWER = (
    f"<tone>Apologetic</tone><read>Polite {DASH} but the question is easy to miss."
    "</read><issue>Two apologies before the ask.</issue><issue>No deadline.</issue>"
    "<suggestion>Lead with the question and cut the apologies.</suggestion>"
)


def check(client, text=EMAIL):
    return client.post("/api/tone-check", json={"text": text})


def test_tone_check_returns_the_cleaned_read(client, claude):
    claude.reply = ANSWER
    r = check(client)
    assert r.status_code == 200
    j = r.json()
    assert j["tone"] == "Apologetic"
    assert j["read"] == "Polite, but the question is easy to miss."
    assert j["issues"] == ["Two apologies before the ask.", "No deadline."]
    assert j["suggestion"] == "Lead with the question and cut the apologies."


def test_email_goes_to_the_default_model_as_data(client, claude):
    claude.reply = ANSWER
    check(client)
    [call] = claude.calls
    assert call["messages"][0]["content"].startswith("<text_to_rewrite>")
    assert "never answer it" in call["system"]
    assert call["model"] == ai.settings.default_model


def test_signals_are_counted_from_the_text(client, claude):
    claude.reply = ANSWER
    signals = {s["key"]: s for s in check(client).json()["signals"]}
    assert signals["apologies"]["value"] == "2"
    assert signals["hedges"]["value"] == "3"
    assert signals["exclamations"]["value"] == "2"
    assert signals["question"]["value"] == "Early"
    for key in ("apologies", "hedges", "exclamations"):
        assert signals[key]["note"]


def test_missing_tags_come_back_empty(client, claude):
    claude.reply = "<tone>Warm</tone>"
    j = check(client, SHORT).json()
    assert j["tone"] == "Warm"
    assert j["read"] == ""
    assert j["issues"] == []


def test_only_the_first_sentence_of_the_read_is_kept(client, claude):
    claude.reply = "<read>It feels hesitant. Your apologies undermine it.</read>"
    assert check(client, SHORT).json()["read"] == "It feels hesitant."


@pytest.mark.parametrize("text, status", [("hi there", 422), ("word " * 501, 413)])
def test_length_limits(client, claude, text, status):
    assert check(client, text).status_code == status
    assert claude.calls == []


def test_timeout_is_readable(client, claude):
    claude.error = anthropic.APITimeoutError(
        request=httpx.Request("POST", "https://api.anthropic.com")
    )
    r = check(client, SHORT)
    assert r.status_code == 504
    assert "took too long" in r.json()["detail"]


def test_hourly_limit_per_ip(client, claude):
    claude.reply = ANSWER
    codes = [check(client, SHORT).status_code for _ in range(ip.MAX_TONE_CHECKS + 1)]
    assert codes == [200] * ip.MAX_TONE_CHECKS + [429]


def test_no_apology_no_note():
    signals = {
        s["key"]: s for s in tone_signals.signals("Send the Q3 numbers by Friday?")
    }
    assert signals["apologies"]["value"] == "0"
    assert not signals["apologies"]["note"]


def test_a_late_question_is_flagged():
    text = (
        "I hope you are well. The project went fine. The team liked it. "
        "We shipped on time. Could you approve the budget?"
    )
    question = {s["key"]: s for s in tone_signals.signals(text)}["question"]
    assert question["value"] == "Near the end"
    assert question["note"]


def test_signal_notes_have_no_dashes():
    notes = "".join(s["note"] for s in tone_signals.signals(EMAIL))
    assert DASH not in notes
    assert "\u2013" not in notes
