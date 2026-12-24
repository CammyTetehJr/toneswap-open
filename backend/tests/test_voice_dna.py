import pytest

from app.models.models import VoiceProfile, VoiceSample
from app.services.voice_dna import (
    compute_baseline,
    extract_signature_moves,
    pick_distinctive_stat,
)


@pytest.mark.parametrize("samples", [[], ["a single sample only"]])
def test_signature_moves_need_two_samples(samples):
    assert extract_signature_moves(samples) == []


def test_words_from_a_single_sample_never_surface():
    moves = extract_signature_moves(
        ["dogs elephants dogs dogs elephants dogs", "bananas are tasty bananas"]
    )
    texts = {m["text"] for m in moves}
    assert not texts & {"dogs", "elephants", "bananas"}


def test_words_recurring_across_samples_surface():
    moves = extract_signature_moves(
        [
            "Honestly, I think the deck landed well. Honestly it was better "
            "than I expected.",
            "Honestly the feedback was mixed. I thought the intro needed work "
            "honestly.",
            "I think the approach is solid. The timeline looks reasonable.",
        ]
    )
    assert "honestly" in [m["text"] for m in moves]
    for move in moves:
        assert move.keys() == {"text", "occurrences", "samples", "type"}
        assert move["samples"] >= 2
        assert move["type"] in ("word", "phrase")


def test_baseline_falls_back_with_few_profiles(db):
    baseline = compute_baseline(db)
    assert baseline["source"] == "fallback"
    assert baseline["sample_profiles"] == 0
    assert 10 < baseline["sentence_length_mean"] < 30
    assert 0 < baseline["type_token_ratio"] < 1
    assert {"avg_word_length", "latinate_ratio", "comma_per_100w"} <= baseline.keys()


def fingerprint(mean=18, ttr=0.55, passive=10, contractions=1.2, words=500):
    return {
        "total_words": words,
        "sentence_length": {"mean": mean, "std": 4},
        "vocabulary": {"type_token_ratio": ttr, "avg_word_length": 4.6},
        "formality": {
            "passive_voice_pct": passive,
            "contraction_per_100w": contractions,
            "latinate_ratio": 0.09,
        },
    }


def baseline(mean=18, ttr=0.55, passive=10, contractions=1.2):
    return {
        "sentence_length_mean": mean,
        "type_token_ratio": ttr,
        "passive_voice_pct": passive,
        "contraction_per_100w": contractions,
    }


@pytest.mark.parametrize("fp", [{}, {"total_words": 5}])
def test_too_little_writing_has_no_distinctive_stat(fp):
    assert pick_distinctive_stat(fp, {}) is None


def test_writing_close_to_baseline_has_no_distinctive_stat():
    assert pick_distinctive_stat(fingerprint(mean=22), baseline(mean=22)) is None


@pytest.mark.parametrize(
    "fp, base, metric",
    [
        (fingerprint(mean=9), baseline(mean=22), "sentence_length"),
        (fingerprint(mean=30), baseline(), "sentence_length"),
        (fingerprint(ttr=0.85), baseline(ttr=0.5), "vocabulary"),
        (fingerprint(passive=1), baseline(passive=12), "active_voice"),
        (fingerprint(passive=25), baseline(), "passive_voice"),
        (fingerprint(contractions=4), baseline(contractions=1), "contractions_high"),
        (fingerprint(contractions=0.2), baseline(contractions=1.5), "contractions_low"),
        (fingerprint(contractions=0), baseline(contractions=1.5), "contractions_low"),
    ],
)
def test_distinctive_stat_headline(fp, base, metric):
    stat = pick_distinctive_stat(fp, base)
    assert stat.keys() == {"label", "value", "metric"}
    assert stat["metric"] == metric
    assert len(stat["value"]) > 10
    assert "—" not in stat["value"] and "–" not in stat["value"]


@pytest.mark.parametrize("action", ["enable", "rotate", "regenerate-paragraph"])
def test_sharing_voice_dna_is_pro_only(client, sign_in, users, action):
    sign_in(users[0])
    r = client.post(f"/api/voice/share/{action}")
    assert r.status_code == 403
    assert "Pro feature" in r.json()["detail"]


def test_shared_voice_dna_is_public_until_disabled(db, client, sign_in, claude, users):
    pro = users[1]
    profile = VoiceProfile(
        user_id=pro.id, name="Default", is_active=True, fingerprint=fingerprint()
    )
    db.add(profile)
    db.flush()
    for text, auto in [("Written by me.", False), ("A collected draft.", True)]:
        db.add(
            VoiceSample(
                user_id=pro.id,
                profile_id=profile.id,
                text=text,
                word_count=3,
                is_auto_collected=auto,
            )
        )
    db.commit()
    claude.reply = "Sunday afternoons are for long walks and short naps."
    sign_in(pro)
    token = client.post("/api/voice/share/enable").json()["share_token"]

    sign_in(None)
    page = client.get(f"/api/voice/share/{token}").json()
    assert page["sample_count"] == 1
    assert page["in_voice_paragraph"] == claude.reply

    sign_in(pro)
    assert client.post("/api/voice/share/disable").status_code == 204
    assert client.get(f"/api/voice/share/{token}").status_code == 404


def test_paragraph_is_not_stored_without_a_model(db, client, sign_in, users):
    pro = users[1]
    profile = VoiceProfile(
        user_id=pro.id, name="Default", is_active=True, fingerprint=fingerprint()
    )
    db.add(profile)
    db.commit()
    sign_in(pro)
    assert client.post("/api/voice/share/regenerate-paragraph").status_code == 400
    assert client.post("/api/voice/share/enable").status_code == 200
    db.refresh(profile)
    assert profile.in_voice_paragraph is None
