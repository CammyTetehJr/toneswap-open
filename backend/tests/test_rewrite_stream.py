import json

import anthropic
import httpx
import pytest

from app.models.models import Rewrite, User
from app.services.rate_limit import check_and_consume

DRAFT = """Hi Dana,

I'm so sorry to bother you again, but I just wanted to check in on the role. \
I know you're probably really busy, so no worries if not, but I was wondering \
if there's any update on the timeline at all?

Thanks so much,
Sam"""
REWRITE = """Hi Dana,

I wanted to follow up on the role. Is there an update on the timeline?

Thanks so much,
Sam"""
MODEL = (
    "<read>Polite, but two apologies come before the question.</read>\n"
    "<plan>Lead with the question, cut the apologies.</plan>\n"
    f"<rewrite>\n{REWRITE}\n</rewrite>\n"
    "<tip>Cut the apologies so the question leads.</tip>"
)
REPLY = (
    "<rewrite>I'm a writing assistant, please share the text "
    "you'd like me to rewrite.</rewrite>"
)
REQ = httpx.Request("POST", "https://api.anthropic.com/v1/messages")


@pytest.fixture
def model(claude):
    """Streams .streamed (default .reply) in 7-char chunks; .fail_after times out."""
    claude.reply = MODEL
    claude.streamed = None
    claude.fail_after = None

    def chunks():
        text = claude.streamed or claude.reply
        for i, start in enumerate(range(0, len(text), 7)):
            if i == claude.fail_after:
                raise anthropic.APITimeoutError(request=REQ)
            yield text[start : start + 7]

    class Stream:
        def __init__(self):
            self.text_stream = chunks()

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    def stream(**kwargs):
        claude.calls.append(kwargs)
        return Stream()

    claude.stream = stream
    return claude


def run(client, **body):
    r = client.post(
        "/api/paraphrase/stream", json={"text": DRAFT, "tone": "casual", **body}
    )
    return [json.loads(line) for line in r.text.splitlines() if line.strip()]


def test_stream_is_unbuffered_ndjson(client, model):
    r = client.post("/api/paraphrase/stream", json={"text": DRAFT, "tone": "casual"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("application/x-ndjson")
    assert r.headers["x-accel-buffering"] == "no"


def test_read_and_plan_come_first_then_the_rewrite_in_pieces(used, client, model):
    events = run(client)
    kinds = [e["type"] for e in events]
    assert kinds[:2] == ["read", "plan"]
    assert kinds[-1] == "done"
    deltas = [e["text"] for e in events if e["type"] == "delta"]
    assert len(deltas) > 3
    assert "".join(deltas).strip() == REWRITE
    assert not any("<" in d for d in deltas)
    assert used() == 1


def test_done_carries_the_full_response(client, model):
    done = run(client)[-1]
    assert done["result"] == REWRITE
    assert done["read"] == "Polite, but two apologies come before the question."
    assert done["plan"] == "Lead with the question, cut the apologies."
    assert done["tips"] == ["Cut the apologies so the question leads."]
    assert done["check"]["question"] == "kept"


def test_stream_and_one_shot_send_the_same_prompt(client, model):
    run(client)
    r = client.post("/api/paraphrase", json={"text": DRAFT, "tone": "casual"})
    assert r.json()["result"] == REWRITE
    assert model.calls[0]["system"] == model.calls[1]["system"]


def test_signed_in_run_is_saved_to_history(db, client, sign_in, model):
    user = User(email="w@test.local", password_hash="x")
    db.add(user)
    db.commit()
    sign_in(user)
    done = run(client, instruction="keep it warm")[-1]
    [row] = db.query(Rewrite).all()
    assert row.rewritten_text == REWRITE
    assert done["rewrite_id"] == row.id
    assert "keep it warm" in model.calls[0]["system"]


def test_polish_streams_without_read_or_plan(client, model):
    model.reply = "<rewrite>Hi Dana, can we meet Friday?</rewrite>"
    events = run(client, text="Hi Dana, can we meet friday?", mode="polish")
    kinds = [e["type"] for e in events]
    assert "read" not in kinds
    assert "delta" in kinds
    assert events[-1]["result"] == "Hi Dana, can we meet Friday?"


def test_timeout_mid_stream_is_an_error_line_and_refunded(used, client, model):
    model.fail_after = 12
    error = run(client)[-1]
    assert error["type"] == "error"
    assert error["status"] == 504
    assert "did not count" in error["message"]
    assert used() == 0


def test_a_streamed_reply_restarts_with_the_retry(client, model):
    model.streamed = REPLY
    events = run(client)
    assert "restart" in [e["type"] for e in events]
    assert events[-1]["result"] == REWRITE


def test_a_reply_twice_is_a_refunded_422(used, client, model):
    model.reply = REPLY
    error = run(client, text="hello how are you")[-1]
    assert error["status"] == 422
    assert "could not rewrite that" in error["message"]
    assert used() == 0


def test_limits_answer_as_json_before_streaming(db, client, model):
    for _ in range(3):
        check_and_consume(db, None, "testclient")
    r = client.post("/api/paraphrase/stream", json={"text": DRAFT, "tone": "casual"})
    assert r.status_code == 429
    assert r.json()["detail"]["code"] == "guest_limit"
    assert model.calls == []


@pytest.mark.parametrize("body", [{"text": ""}, {"recipient": "the CEO"}])
def test_bad_requests_are_refused_before_streaming(client, model, body):
    payload = {"text": DRAFT, "tone": "casual", **body}
    assert client.post("/api/paraphrase/stream", json=payload).status_code == 400
