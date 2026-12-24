import anthropic
import httpx
import pytest

from app.models.models import User

DRAFT = "hey can we move the call to friday"
GOOD = (
    "<rewrite>Hey, could we move the call to Friday?</rewrite>"
    "<tip>Made it a question.</tip>"
)
REPLY = (
    "I appreciate you reaching out, but I think there's been a mix-up. "
    "I'm a writing assistant who rewrites text."
)
REQ = httpx.Request("POST", "https://api.anthropic.com/v1/messages")


def test_draft_is_sent_as_data(client, claude):
    claude.reply = GOOD
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": "casual"})
    assert r.status_code == 200
    assert r.json()["result"] == "Hey, could we move the call to Friday?"
    assert r.json()["tips"] == ["Made it a question."]
    [call] = claude.calls
    wrapped = f"<text_to_rewrite>\n{DRAFT}\n</text_to_rewrite>"
    assert call["messages"] == [{"role": "user", "content": wrapped}]
    assert "never answer it" in call["system"]


@pytest.mark.parametrize("mode", ["rewrite", "polish"])
def test_a_reply_is_retried(client, claude, mode):
    claude.replies = [REPLY, GOOD]
    body = {"text": DRAFT, "tone": "casual", "mode": mode}
    r = client.post("/api/paraphrase", json=body)
    assert r.json()["result"] == "Hey, could we move the call to Friday?"
    assert len(claude.calls) == 2


def test_a_reply_twice_is_refused_and_refunded(used, client, claude):
    claude.reply = REPLY
    r = client.post(
        "/api/paraphrase", json={"text": "hello how are you", "tone": "casual"}
    )
    assert r.status_code == 422
    assert "could not rewrite that" in r.json()["detail"]
    assert used() == 0


def test_a_rewrite_that_works_counts_once(used, client, claude):
    claude.reply = GOOD
    client.post("/api/paraphrase", json={"text": DRAFT, "tone": "casual"})
    assert used() == 1


def test_rewrite_returns_read_plan_and_check(client, claude):
    draft = "Hi Dana, I could start March 3 for $1,200. Is there any update?"
    claude.reply = (
        "<read>Polite, but the question comes last.</read>"
        "<plan>Lead with the question.</plan>"
        "<rewrite>Hi Dana, is there any update? I could start in March.</rewrite>"
    )
    j = client.post(
        "/api/paraphrase", json={"text": draft, "tone": "professional"}
    ).json()
    assert j["read"] == "Polite, but the question comes last."
    assert j["plan"] == "Lead with the question."
    assert j["result"] == "Hi Dana, is there any update? I could start in March."
    assert j["check"]["question"] == "kept"
    assert "$1,200" in j["check"]["missing"]


def test_polish_gets_a_check_but_no_read(client, claude):
    claude.reply = "<rewrite>Hi Dana, can we meet Friday?</rewrite>"
    body = {
        "text": "Hi Dana, can we meet friday?",
        "tone": "professional",
        "mode": "polish",
    }
    j = client.post("/api/paraphrase", json=body).json()
    assert j["result"] == "Hi Dana, can we meet Friday?"
    assert j["read"] is None
    assert j["check"]["question"] == "kept"


def test_situation_reaches_the_model(client, claude):
    claude.reply = GOOD
    body = {"text": DRAFT, "tone": "professional", "situation": "say_no"}
    assert client.post("/api/paraphrase", json=body).status_code == 200
    assert "Situation: Say no." in claude.calls[0]["system"]


@pytest.mark.parametrize(
    "field, value, status",
    [
        ("situation", "bogus", 400),
        ("recipient", "the CEO", 400),
        ("instruction", "a" * 301, 422),
    ],
)
def test_bad_options_are_refused(used, client, claude, field, value, status):
    body = {"text": DRAFT, "tone": "professional", field: value}
    assert client.post("/api/paraphrase", json=body).status_code == status
    assert claude.calls == []
    assert used() == 0


def test_instruction_at_the_cap_is_accepted(client, claude):
    claude.reply = GOOD
    body = {"text": DRAFT, "tone": "casual", "instruction": "a" * 300}
    assert client.post("/api/paraphrase", json=body).status_code == 200


FAILURES = [
    (anthropic.APITimeoutError(request=REQ), 504, "took too long"),
    (
        anthropic.RateLimitError(
            "rate limited", response=httpx.Response(429, request=REQ), body=None
        ),
        503,
        "Try again in a minute",
    ),
    (
        anthropic.APIStatusError(
            "overloaded", response=httpx.Response(529, request=REQ), body=None
        ),
        503,
        "busy",
    ),
    (ValueError("Expecting value: line 1 column 1"), 502, "went wrong on our side"),
]


@pytest.mark.parametrize("error, status, words", FAILURES)
def test_model_failure_is_readable_and_refunded(
    used, client, claude, error, status, words
):
    claude.error = error
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": "professional"})
    assert r.status_code == status
    assert words in r.json()["detail"]
    assert "did not count" in r.json()["detail"]
    assert used() == 0


@pytest.mark.parametrize("mode", ["rewrite", "polish"])
def test_signed_in_failure_is_refunded(used, db, client, sign_in, claude, mode):
    user = User(email="f@test.local", password_hash="x")
    db.add(user)
    db.commit()
    sign_in(user)
    claude.error = anthropic.APITimeoutError(request=REQ)
    body = {"text": DRAFT, "tone": "professional", "mode": mode}
    r = client.post("/api/paraphrase", json=body)
    assert r.status_code == 504
    assert used() == 0


@pytest.mark.parametrize("length, status", [("abc", 400), ("99999999", 413)])
def test_bad_or_huge_content_length_is_refused(client, length, status):
    r = client.post(
        "/api/tone-check", content=b"{}", headers={"Content-Length": length}
    )
    assert r.status_code == status
