from datetime import datetime, timedelta
from functools import partial

import pytest

from app.models.models import Rewrite, User, VoiceProfile, VoiceSample
from app.routes import history, paraphrase
from app.services import ai, ip, voice_context
from app.services.fingerprint import (
    FINGERPRINT_VERSION,
    compute_fingerprint,
    fingerprint_to_prompt,
    score_fingerprint_match,
)

SENTENCE = (
    "I had a look at the numbers this morning — "
    "they hold up better than I expected, honestly. "
)
LONG_PASTE = "Hey Sam,\n\n" + SENTENCE * 30 + "\n\nCheers,\nCam"
EMAIL_PASTE = (
    "Hey Priya,\n\nQuick one — can you send the deck before Friday? "
    "I want a day to read it properly.\n\nCheers,\nCam"
)
DRAFT = (
    "hi can you check the report i sent yesterday and tell me if its ok "
    "because i need to send it to the client today"
)
AI_TEXT = (
    "Dear colleague, I hope this message finds you well. "
    "I am writing to follow up regarding the report I shared yesterday."
)
NEW_DRAFT = (
    "hey priya can you look at the deck tonight and tell me what you think "
    "about the pricing slide before friday"
)

DASH_FP = compute_fingerprint([LONG_PASTE, EMAIL_PASTE])
PLAIN_FP = compute_fingerprint(
    [
        "I think we should go ahead. The plan is fine and the budget works. "
        "Let me know."
    ]
    * 3
)


@pytest.fixture
def user(db):
    user = User(email="v@test.local", password_hash="x")
    db.add(user)
    db.flush()
    db.add(VoiceProfile(user_id=user.id, name="Default", is_active=True))
    db.commit()
    return user


@pytest.fixture
def profile(db, user):
    return db.query(VoiceProfile).filter_by(user_id=user.id).one()


def add_sample(db, user, profile, text, **kw):
    sample = VoiceSample(
        user_id=user.id,
        profile_id=profile.id,
        text=text,
        word_count=len(text.split()),
        **kw,
    )
    db.add(sample)
    return sample


@pytest.fixture
def legacy(db, user, profile):
    """Pasted writing, three newer drafts, and an AI sample an old version saved."""
    now = datetime.utcnow()
    add = partial(add_sample, db, user, profile)
    add(LONG_PASTE, context="general", created_at=now - timedelta(days=30))
    add(EMAIL_PASTE, context="email", created_at=now - timedelta(days=20))
    for i in range(3):
        add(
            f"{DRAFT} ({i})",
            context="general",
            is_auto_collected=True,
            created_at=now - timedelta(hours=i),
        )
    rewrite = Rewrite(
        user_id=user.id,
        original_text=DRAFT,
        rewritten_text=AI_TEXT,
        tone="professional",
        word_count=20,
    )
    db.add(rewrite)
    db.flush()
    add(AI_TEXT * 2, context="general", source_rewrite_id=rewrite.id, created_at=now)
    db.commit()
    return rewrite


@pytest.fixture
def samples(db, profile, legacy):
    return voice_context.profile_samples(db, profile.id)


@pytest.fixture
def chosen(samples):
    return voice_context.prompt_samples(samples, voice_context.EMAIL_CONTEXTS)


def test_pasted_writing_outranks_newer_drafts(chosen):
    assert chosen[0].startswith("Hey Sam")


def test_email_samples_are_used_for_email_rewrites(chosen):
    assert any(c.startswith("Hey Priya") for c in chosen)


def test_ai_output_never_counts_as_the_users_writing(samples, chosen):
    fp_texts = voice_context.fingerprint_texts(samples)
    assert fp_texts[0].startswith("Hey Sam")
    for text in chosen + fp_texts:
        assert "hope this message finds you well" not in text


def test_long_sample_is_cut_at_a_sentence_end_within_budget(chosen):
    assert 400 < len(chosen[0]) <= voice_context.PROMPT_SAMPLE_CHARS
    assert chosen[0].rstrip().endswith((".", "?", "!"))
    assert sum(map(len, chosen)) <= voice_context.PROMPT_TOTAL_CHARS
    assert len(chosen) <= voice_context.PROMPT_SAMPLES


def test_trim_stops_at_a_sentence_end():
    trimmed = voice_context.trim("First sentence here. Second one.", 25)
    assert trimmed == "First sentence here."


def test_samples_outside_the_contexts_are_left_out(samples):
    assert voice_context.prompt_samples(samples, ("linkedin",)) == []


def test_greeting_and_signoff_habits_reach_the_prompt():
    assert DASH_FP["version"] == FINGERPRINT_VERSION
    assert DASH_FP["habits"] == {"greeting": "Hey", "signoff": "Cheers,"}
    directives = fingerprint_to_prompt(DASH_FP)
    assert '"Hey <name>,"' in directives and '"Cheers,"' in directives
    assert "Do not add a greeting the text does not have" in directives


def test_one_off_greetings_are_not_habits():
    fp = compute_fingerprint(
        ["Hello Sam,\nfine.\nBest,\nCam", "Hey Jo,\nok.\nCheers,\nCam"]
    )
    assert fp["habits"] == {"greeting": None, "signoff": None}


def test_dash_habit_is_measured_and_reaches_the_prompt():
    assert DASH_FP["punctuation"]["dash_per_100w"] > 0.3
    assert "writes with dashes" in fingerprint_to_prompt(DASH_FP)


@pytest.mark.parametrize(
    "fingerprint, banned", [(PLAIN_FP, True), (None, True), (DASH_FP, False)]
)
def test_dash_ban_is_dropped_only_for_dash_writers(fingerprint, banned):
    rules = ai._punctuation_rules_for(fingerprint)
    assert ("NEVER use em dashes" in rules) is banned


def test_dashes_are_cleaned_only_for_users_who_do_not_write_them():
    text = "Fine — send it."
    assert ai._clean_ai_artifacts(text, DASH_FP) == text
    assert "—" not in ai._clean_ai_artifacts(text, PLAIN_FP)


def test_short_text_gets_no_score():
    short = "Hey Sam, numbers look fine. Cheers, Cam"
    assert score_fingerprint_match(DASH_FP, short)["score"] == 0


def test_own_greeting_and_signoff_score_higher():
    body = SENTENCE * 4
    same = score_fingerprint_match(DASH_FP, f"Hey Sam,\n\n{body}\n\nCheers,\nCam")
    other = score_fingerprint_match(
        DASH_FP, f"Dear Sam,\n\n{body}\n\nKind regards,\nCam"
    )
    assert same["score"] > other["score"]
    assert any(b["category"] == "habits" for b in same["breakdown"])


def test_similar_writing_scores_higher_than_different_writing():
    fp = compute_fingerprint(
        [
            "I think we should move forward with this plan. It makes sense given "
            "the timeline and the budget we have. Let me know if you have "
            "questions. I can walk you through it on a call this week if that "
            "helps.",
            "The meeting went well yesterday. We covered the key points and "
            "everyone seemed aligned. I will send the notes later today. Ping me "
            "if anything looks off and I will fix it before Friday.",
        ]
    )
    similar = score_fingerprint_match(
        fp,
        "I wanted to follow up on our conversation. The proposal looks solid and "
        "I think we can proceed. Let me know if anything is unclear. I can send "
        "the numbers over later today if you want them. We can also talk it "
        "through on Thursday if that is easier for you.",
    )
    different = score_fingerprint_match(
        fp,
        "The ramifications of this unprecedented paradigm shift necessitate a "
        "comprehensive reevaluation of our methodological framework! "
        "Consequently, institutional stakeholders must collaboratively "
        "operationalize transformative implementation strategies immediately! "
        "Furthermore, organisational infrastructure modernisation constitutes an "
        "indispensable prerequisite for sustainable competitiveness!",
    )
    assert similar["score"] > different["score"]
    assert len(similar["breakdown"]) == 4
    for item in similar["breakdown"]:
        assert {"category", "label", "score"} <= item.keys()


@pytest.fixture
def model(monkeypatch):
    """Stubs the quota, the model and the background recompute; records both."""
    seen = {"recomputed": []}

    def fake_paraphrase(text, tone, examples, samples, profile, fingerprint, **kw):
        seen.update(samples=samples, fingerprint=fingerprint)
        return "Rewritten text that is long enough to keep.", None, {}

    def consume(db, user, ip):
        return {"allowed": True, "daily_remaining": 1}

    monkeypatch.setattr(paraphrase, "check_and_consume", consume)
    monkeypatch.setattr(ai, "paraphrase", fake_paraphrase)
    for module in (paraphrase, history):
        monkeypatch.setattr(
            module, "recompute_profile_async", seen["recomputed"].append
        )
    return seen


def rewrite(client, path="/api/paraphrase"):
    return client.post(path, json={"text": NEW_DRAFT, "tone": "professional"})


def test_rewrite_sends_ranked_samples_and_rebuilds_old_fingerprint(
    db, client, sign_in, model, user, profile, legacy
):
    sign_in(user)
    profile.fingerprint = {"version": 1, "total_words": 50}
    db.commit()
    assert rewrite(client).status_code == 200
    assert model["samples"][0].startswith("Hey Sam")
    assert model["fingerprint"]["version"] == FINGERPRINT_VERSION


def test_drafts_keep_being_collected_alongside_own_samples(
    db, client, sign_in, model, user, profile, legacy
):
    sign_in(user)
    voice_context.refresh_fingerprint(db, profile)
    words_before = profile.fingerprint["total_words"]
    count = db.query(VoiceSample).count()
    assert rewrite(client).json()["sample_added"] is True
    assert db.query(VoiceSample).count() == count + 1
    db.refresh(profile)
    assert profile.fingerprint["total_words"] > words_before
    assert model["recomputed"] == [profile.id]


def test_auto_collection_stops_at_twenty_drafts(
    db, client, sign_in, model, user, profile
):
    sign_in(user)
    for i in range(20):
        add_sample(db, user, profile, f"{DRAFT} {i}", is_auto_collected=True)
    db.commit()
    assert rewrite(client).json()["sample_added"] is False
    assert db.query(VoiceSample).count() == 20


@pytest.mark.parametrize("path", ["/api/paraphrase", "/api/paraphrase/stream"])
def test_voice_learning_off_collects_no_drafts(db, client, sign_in, model, user, path):
    user.voice_learning_enabled = False
    db.commit()
    sign_in(user)
    r = rewrite(client, path)
    assert r.status_code == 200
    assert "Rewritten text" in r.text
    assert db.query(VoiceSample).count() == 0


@pytest.mark.parametrize("path", ["/api/paraphrase", "/api/paraphrase/stream"])
def test_both_rewrite_routes_collect_drafts(db, client, sign_in, model, user, path):
    sign_in(user)
    assert rewrite(client, path).status_code == 200
    assert db.query(VoiceSample).count() == 1


def test_save_style_adds_no_voice_sample(db, client, sign_in, model, user):
    sign_in(user)
    saved = Rewrite(
        user_id=user.id,
        original_text=NEW_DRAFT,
        rewritten_text=AI_TEXT * 3,
        tone="professional",
        word_count=60,
    )
    db.add(saved)
    db.commit()
    r = client.patch(f"/api/history/{saved.id}/save-style")
    assert r.json()["saved_as_style"] is True
    assert db.query(VoiceSample).count() == 0


def test_save_style_off_removes_a_legacy_ai_sample(
    db, client, sign_in, model, user, profile, legacy
):
    sign_in(user)
    client.patch(f"/api/history/{legacy.id}/save-style")
    client.patch(f"/api/history/{legacy.id}/save-style")
    assert not db.query(VoiceSample).filter_by(source_rewrite_id=legacy.id).count()
    assert model["recomputed"] == [profile.id]


def test_voice_page_hides_auto_collected_drafts(client, sign_in, user, legacy):
    sign_in(user)
    texts = [s["text"] for s in client.get("/api/voice/profile").json()["samples"]]
    assert len(texts) == 3
    assert not any(t.startswith(DRAFT) for t in texts)


def test_draft_with_like_wildcards_is_not_a_duplicate(
    db, client, sign_in, model, user, profile
):
    sign_in(user)
    add_sample(db, user, profile, NEW_DRAFT, is_auto_collected=True)
    db.commit()
    wildcard = "hey_priya" + NEW_DRAFT[len("hey priya") :]
    r = client.post("/api/paraphrase", json={"text": wildcard, "tone": "professional"})
    assert r.json()["sample_added"] is True
    assert rewrite(client).json()["sample_added"] is False


def test_voice_analysis_is_limited_per_hour(client, sign_in, user, monkeypatch):
    monkeypatch.setattr(ip, "MAX_VOICE_ANALYSES", 2)
    sign_in(user)
    codes = [client.delete("/api/voice/samples/999").status_code for _ in range(3)]
    assert codes == [404, 404, 429]
