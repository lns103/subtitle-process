"""SDH 大写片段规则测试：超过 5 个大写字母进入候选，交给 AI/人工判断。"""

from __future__ import annotations

import pytest

from subtitle_engine.domain.sdh import DEFAULT_SDH_RULES, analyze_text


def test_uppercase_span_flags_mixed_line_with_slash_action() -> None:
    reasons, action, after, confidence = analyze_text("/DÖRRKNACKNING/ Killbastu!")
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"
    assert confidence == pytest.approx(0.5)


def test_uppercase_span_does_not_require_slashes() -> None:
    reasons, action, after, _confidence = analyze_text("DÖRRKNACKNING Killbastu!")
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"


def test_uppercase_span_merges_multi_word_action() -> None:
    reasons, action, after, _confidence = analyze_text("DOOR SLAMS Killbastu!")
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"


def test_uppercase_span_strips_multiple_wrapped_actions() -> None:
    reasons, action, after, _confidence = analyze_text(
        "/LONGWORD/ /OTHERLONG/ Killbastu!"
    )
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"


def test_uppercase_span_handles_diacritics() -> None:
    reasons, action, after, _confidence = analyze_text("ÅÄÖÅÄÖ Killbastu!")
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"


@pytest.mark.parametrize(
    "text",
    [
        "NASA announced the launch.",
        "STOP! Don't move.",
        "iPhone is here.",
        "McDonald's is here.",
        "ABCDE! Killbastu!",
    ],
)
def test_uppercase_span_ignores_short_or_mixed_case_tokens(text: str) -> None:
    reasons, action, after, _confidence = analyze_text(text)
    assert "uppercase_span" not in reasons
    assert action == "keep"
    assert after == text


def test_uppercase_span_threshold_is_inclusive() -> None:
    reasons, action, after, _confidence = analyze_text("ABCDEF! Killbastu!")
    assert reasons == ["uppercase_span"]
    assert action == "rewrite"
    assert after == "Killbastu!"


def test_uppercase_span_threshold_can_be_raised() -> None:
    reasons, action, after, _confidence = analyze_text(
        "/DÖRRKNACKNING/ Killbastu!", uppercase_span_min_length=15
    )
    assert reasons == []
    assert action == "keep"
    assert after == "/DÖRRKNACKNING/ Killbastu!"


def test_uppercase_span_can_be_disabled() -> None:
    reasons, action, after, _confidence = analyze_text(
        "/DÖRRKNACKNING/ Killbastu!", rules=["bracketed", "uppercase"]
    )
    assert reasons == []
    assert action == "keep"
    assert after == "/DÖRRKNACKNING/ Killbastu!"


def test_whole_uppercase_line_stays_on_uppercase_rule() -> None:
    reasons, action, _after, _confidence = analyze_text("THIS IS VERY LOUD")
    assert "uppercase" in reasons
    assert "uppercase_span" not in reasons
    assert action == "remove"


def test_uppercase_span_is_enabled_in_default_scan_rules() -> None:
    assert "uppercase_span" in DEFAULT_SDH_RULES
