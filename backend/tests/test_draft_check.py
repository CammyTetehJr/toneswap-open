import pytest

from app.services.draft_check import check

DRAFT = """Hi Dana,

I interviewed last Tuesday with Priya Shah at Acme Labs and could start on \
March 3. Is there any update? Call me at 3pm, the fee was $1,200 and the deck \
is at www.acme.test/deck or ask ops@acme.test.

Thanks so much,
Sam Lee"""
SHORT = """Hi Dana,

Following up on my interview on Tuesday with Priya. Any update? Call me at 3 PM.

Thanks,
Sam"""


def test_kept_and_missing_details():
    result = check(DRAFT, SHORT)
    assert result["question"] == "kept"
    assert {"Dana", "Priya Shah", "Sam Lee", "Tuesday", "3pm"} <= set(result["kept"])
    missing = {
        "Acme Labs",
        "March",
        "3",
        "$1,200",
        "www.acme.test/deck",
        "ops@acme.test",
    }
    assert missing <= set(result["missing"])
    assert not {"Hi", "Thanks"} & set(result["kept"] + result["missing"])


def test_unchanged_draft_keeps_everything():
    result = check(DRAFT, DRAFT)
    assert result["missing"] == []
    assert result["question"] == "kept"


def test_lower_case_draft_has_no_false_names():
    result = check(
        "hey can we move the call to friday", "Could we move the call to Friday?"
    )
    assert result == {"kept": ["friday"], "missing": [], "question": None}


@pytest.mark.parametrize(
    "draft, rewrite, missing",
    [
        ("See you at 10:30.", "See you at 10.30.", ["10:30"]),
        ("Thanks Fri", "Thanks Friday", []),
        ("I sat in the sun with Jo.", "I met Jo.", []),
    ],
)
def test_missing(draft, rewrite, missing):
    assert check(draft, rewrite)["missing"] == missing


def test_dropped_question_is_flagged():
    assert check("Can we meet Friday?", "Let's meet Friday.")["question"] == "dropped"


def test_at_most_eight_missing_items():
    names = " ".join(f"Name{i} Person." for i in range(20))
    guests = " and ".join(f"Guest{i}" for i in range(20))
    assert len(check(f"{names} I met {guests}", "")["missing"]) <= 8
