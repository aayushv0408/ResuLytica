import pytest
from app.services.uncertainty_engine import UncertaintyEngine


def test_ungrounded_quote_triggers_low_reliability():
    engine = UncertaintyEngine()
    requirements = [
        {"id": "req-1", "skill_name": "Python", "mandatory": True, "weight": 50.0},
        {"id": "req-2", "skill_name": "Docker", "mandatory": False, "weight": 50.0},
    ]

    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "SUPPORTED",
            "validation_status": "FAILED_UNGROUNDED",
            "evidence": [{"validation_status": "FAILED_UNGROUNDED"}],
        },
        {
            "requirement_id": "req-2",
            "match_status": "SUPPORTED",
            "validation_status": "VALIDATED",
            "evidence": [{"validation_status": "VALIDATED"}],
        },
    ]

    scores = {"overall_score": 50.0, "direct_fit_score": 50.0, "evidence_coverage": 50.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSED",
    )

    assert result.reliability_level == "LOW"
    assert result.review_required is True
    assert any(f["code"] == "FAILED_QUOTE_VALIDATION" for f in result.flags)


def test_missing_mandatory_requirement_triggers_review():
    engine = UncertaintyEngine()
    requirements = [
        {"id": "req-1", "skill_name": "Python", "mandatory": True, "weight": 50.0},
        {"id": "req-2", "skill_name": "AWS", "mandatory": False, "weight": 50.0},
    ]

    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "INSUFFICIENT_INFORMATION",  # Mandatory missing!
            "validation_status": "VALIDATED",
            "evidence": [],
        },
        {
            "requirement_id": "req-2",
            "match_status": "SUPPORTED",
            "validation_status": "VALIDATED",
            "evidence": [{"validation_status": "VALIDATED"}],
        },
    ]

    scores = {"overall_score": 50.0, "direct_fit_score": 50.0, "evidence_coverage": 50.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSED",
    )

    assert result.review_required is True
    assert any(f["code"] == "MISSING_MANDATORY_REQUIREMENTS" for f in result.flags)


def test_reliability_never_multiplies_suitability():
    """TRD Requirement: Never let a reliability score secretly multiply suitability

    or penalize candidates because evidence is incomplete.
    """
    engine = UncertaintyEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python", "weight": 50.0},
        {"id": "req-2", "skill_name": "Kubernetes", "weight": 50.0},
    ]

    assessments = [
        {"requirement_id": "req-1", "match_status": "SUPPORTED", "validation_status": "VALIDATED"},
        {"requirement_id": "req-2", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"},
    ]

    scores = {"overall_score": 75.0, "direct_fit_score": 50.0, "evidence_coverage": 50.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSED",
    )

    # Suitability multiplier must be explicitly documented as False
    assert result.diagnostics["suitability_multiplier_applied"] is False
    # Overall score remains 75.0 (independent of reliability status)
    assert scores["overall_score"] == 75.0


def test_low_coverage_and_parsing_failure_flags():
    """Detects LOW_EVIDENCE_COVERAGE and PARSING_FAILURES flags."""
    engine = UncertaintyEngine()

    requirements = [{"id": "req-1", "skill_name": "Cloud", "weight": 100.0}]
    assessments = [{"requirement_id": "req-1", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"}]
    scores = {"overall_score": None, "direct_fit_score": None, "evidence_coverage": 0.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSE_ERROR",
    )

    assert result.reliability_level == "LOW"
    assert result.review_required is True
    assert any(f["code"] == "PARSING_FAILURES" for f in result.flags)
    assert any(f["code"] == "LOW_EVIDENCE_COVERAGE" for f in result.flags)


def test_conflicting_information_flag():
    """Detects CONFLICTING_INFORMATION when an explicit contradiction is found."""
    engine = UncertaintyEngine()

    requirements = [{"id": "req-1", "skill_name": "Security Clearance", "weight": 100.0}]
    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "CONTRADICTED",
            "validation_status": "VALIDATED",
            "explanation": "Resume explicitly states no active security clearance.",
        }
    ]
    scores = {"overall_score": 50.0, "direct_fit_score": 0.0, "evidence_coverage": 100.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSED",
    )

    assert any(f["code"] == "CONFLICTING_INFORMATION" for f in result.flags)
    assert result.review_required is True


def test_high_reliability_with_strong_grounding():
    """Verifies that complete evidence and verified grounding produce HIGH reliability."""
    engine = UncertaintyEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python", "weight": 50.0},
        {"id": "req-2", "skill_name": "FastAPI", "weight": 50.0},
    ]

    assessments = [
        {"requirement_id": "req-1", "match_status": "SUPPORTED", "validation_status": "VALIDATED"},
        {"requirement_id": "req-2", "match_status": "SUPPORTED", "validation_status": "VALIDATED"},
    ]

    scores = {"overall_score": 95.0, "direct_fit_score": 100.0, "evidence_coverage": 100.0}

    result = engine.analyze(
        assessments=assessments,
        requirements=requirements,
        scores=scores,
        parse_status="PARSED",
    )

    assert result.reliability_level == "HIGH"
    assert result.review_required is False
    assert len(result.flags) == 0
