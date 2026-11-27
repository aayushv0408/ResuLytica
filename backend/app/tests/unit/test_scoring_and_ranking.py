import pytest
from app.services.scoring_engine import ScoringEngine


def test_direct_fit_calculation():
    engine = ScoringEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python", "weight": 40.0},
        {"id": "req-2", "skill_name": "FastAPI", "weight": 30.0},
        {"id": "req-3", "skill_name": "Docker", "weight": 30.0},
    ]

    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "SUPPORTED",  # 1.0 -> 0.40
            "validation_status": "VALIDATED",
            "evidence": [{"validation_status": "VALIDATED"}],
        },
        {
            "requirement_id": "req-2",
            "match_status": "PARTIALLY_SUPPORTED",  # 0.5 -> 0.15
            "validation_status": "VALIDATED",
            "evidence": [{"validation_status": "VALIDATED"}],
        },
        {
            "requirement_id": "req-3",
            "match_status": "INSUFFICIENT_INFORMATION",  # Unknown -> not in K_c
            "validation_status": "VALIDATED",
            "evidence": [],
        },
    ]

    scores = engine.calculate_scores(
        assessments=assessments,
        requirements=requirements,
        alpha=0.8,
        beta=0.2,
    )

    # Absolute direct fit: 40% * 1.0 + 30% * 0.5 = 55.0%
    assert scores.direct_fit_score == 55.0
    # Evidence coverage: 40% + 30% = 70.0% of approved weight is assessable
    assert scores.evidence_coverage == 70.0
    # Assessable direct fit strictly over K_c (req-1 and req-2 sum to 70 weight):
    # 100 * (40 * 1.0 + 30 * 0.5) / 70 = 55 / 70 * 100 = 78.6%
    assert scores.assessable_direct_fit_score == 78.6


def test_ungrounded_evidence_penalty():
    engine = ScoringEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python", "weight": 50.0},
        {"id": "req-2", "skill_name": "PostgreSQL", "weight": 50.0},
    ]

    # Candidate claimed Python, but evidence quote failed grounding validation
    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "SUPPORTED",
            "validation_status": "FAILED_UNGROUNDED",  # Must get zero credit
            "evidence": [{"validation_status": "FAILED_UNGROUNDED"}],
        },
        {
            "requirement_id": "req-2",
            "match_status": "SUPPORTED",
            "validation_status": "VALIDATED",
            "evidence": [{"validation_status": "VALIDATED"}],
        },
    ]

    scores = engine.calculate_scores(
        assessments=assessments,
        requirements=requirements,
        alpha=0.8,
        beta=0.2,
    )

    # Only req-2 gets credit (50% * 1.0 = 50.0%)
    assert scores.direct_fit_score == 50.0


def test_empty_evidence_produces_none_direct_fit():
    """TRD Requirement: If no requirements are assessable, direct fit should be

    null/'Not enough evidence', not 0.
    """
    engine = ScoringEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Kubernetes", "weight": 50.0},
        {"id": "req-2", "skill_name": "Distributed Databases", "weight": 50.0},
    ]

    # Candidate has no assessable evidence (all missing)
    assessments = [
        {"requirement_id": "req-1", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"},
        {"requirement_id": "req-2", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"},
    ]

    scores = engine.calculate_scores(assessments=assessments, requirements=requirements)

    assert scores.is_direct_fit_assessable is False
    assert scores.direct_fit_score is None
    assert scores.assessable_direct_fit_score is None
    assert scores.overall_score is None
    assert scores.evidence_coverage == 0.0


def test_unknown_evidence_not_automatically_zero():
    """Verifies that missing evidence (silence) is treated as unknown (K_c exclusion)

    rather than being falsely equated to proven contradictory failure.
    """
    engine = ScoringEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python", "weight": 50.0},
        {"id": "req-2", "skill_name": "C++", "weight": 50.0},
    ]

    # Candidate A: Knows Python, C++ is unmentioned (INSUFFICIENT_INFORMATION)
    cand_a_assessments = [
        {"requirement_id": "req-1", "match_status": "SUPPORTED", "validation_status": "VALIDATED"},
        {"requirement_id": "req-2", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"},
    ]
    scores_a = engine.calculate_scores(cand_a_assessments, requirements)

    # Candidate B: Knows Python, C++ is explicitly CONTRADICTED (resume says "No C/C++ knowledge")
    cand_b_assessments = [
        {"requirement_id": "req-1", "match_status": "SUPPORTED", "validation_status": "VALIDATED"},
        {"requirement_id": "req-2", "match_status": "CONTRADICTED", "validation_status": "VALIDATED"},
    ]
    scores_b = engine.calculate_scores(cand_b_assessments, requirements)

    # For Candidate A: K_c has only req-1, so assessable direct fit is 100.0%
    assert scores_a.assessable_direct_fit_score == 100.0
    assert scores_a.evidence_coverage == 50.0

    # For Candidate B: K_c has both req-1 and req-2, so assessable direct fit is (50 * 1.0 + 50 * 0.0) / 100 = 50.0%
    assert scores_b.assessable_direct_fit_score == 50.0
    assert scores_b.evidence_coverage == 100.0


def test_component_breakdown_traceability():
    """Verifies full explainability: any overall score can be traced step-by-step

    back to exact requirement weights, match values, and validated quotes.
    """
    engine = ScoringEngine()

    requirements = [
        {"id": "req-1", "skill_name": "Python Core", "weight": 60.0},
        {"id": "req-2", "skill_name": "Postgres SQL", "weight": 40.0},
    ]

    assessments = [
        {
            "requirement_id": "req-1",
            "match_status": "SUPPORTED",
            "validation_status": "VALIDATED",
            "explanation": "5 years Python experience",
            "evidence": [{"quote_text": "Built Python services"}],
        },
        {
            "requirement_id": "req-2",
            "match_status": "PARTIALLY_SUPPORTED",
            "validation_status": "VALIDATED",
            "explanation": "MySQL background",
            "evidence": [{"quote_text": "Maintained MySQL"}],
        },
    ]

    scores = engine.calculate_scores(assessments, requirements)

    assert len(scores.component_breakdown) == 2
    comp1 = scores.component_breakdown[0]
    comp2 = scores.component_breakdown[1]

    assert comp1.requirement_id == "req-1"
    assert comp1.weight == 60.0
    assert comp1.match_value == 1.0
    assert comp1.weighted_contribution == 60.0
    assert comp1.evidence_quotes == ["Built Python services"]

    assert comp2.requirement_id == "req-2"
    assert comp2.weight == 40.0
    assert comp2.match_value == 0.5
    assert comp2.weighted_contribution == 20.0

    # Total direct fit = 60.0 + 20.0 = 80.0
    assert scores.direct_fit_score == round(comp1.weighted_contribution + comp2.weighted_contribution, 1)


def test_potential_fit_tentative_label_and_decoupling():
    """Verifies that Potential Fit is decoupled from Direct Fit, labeled tentative,

    and carries an explicit experimental configuration disclaimer.
    """
    engine = ScoringEngine()

    requirements = [{"id": "req-1", "skill_name": "Go Microservices", "weight": 100.0}]
    assessments = [{"requirement_id": "req-1", "match_status": "INSUFFICIENT_INFORMATION", "validation_status": "VALIDATED"}]

    potential_payload = {
        "adjacent_skills_score": 85.0,
        "learning_trajectory_score": 90.0,
        "project_depth_score": 80.0,
        "summary": "Demonstrates rapid framework adoption.",
    }

    scores = engine.calculate_scores(
        assessments=assessments,
        requirements=requirements,
        potential_data=potential_payload,
    )

    # Direct fit is None (no direct evidence for Go)
    assert scores.direct_fit_score is None

    # Potential fit is computed: 0.35 * 85 + 0.35 * 90 + 0.30 * 80 = 29.75 + 31.5 + 24.0 = 85.25 -> 85.2
    assert scores.potential_fit_score == 85.2

    # Must be marked tentative
    assert scores.potential_analysis["is_tentative"] is True
    assert scores.potential_analysis["label"] == "TENTATIVE_POTENTIAL"
    assert "does NOT represent confirmed direct competence" in scores.potential_analysis["disclaimer"]


def test_scoring_configuration_versioned_and_configurable():
    """Verifies scoring version tracking and customizable alpha/beta weighting."""
    engine = ScoringEngine()

    requirements = [{"id": "req-1", "skill_name": "Python", "weight": 100.0}]
    assessments = [{"requirement_id": "req-1", "match_status": "SUPPORTED", "validation_status": "VALIDATED"}]

    potential_payload = {
        "adjacent_skills_score": 50.0,
        "learning_trajectory_score": 50.0,
        "project_depth_score": 50.0,
    }

    # Test 1: Alpha 0.8, Beta 0.2
    scores_1 = engine.calculate_scores(assessments, requirements, potential_payload, alpha=0.8, beta=0.2)
    # Overall = 0.8 * 100 + 0.2 * 50 = 90.0
    assert scores_1.overall_score == 90.0
    assert scores_1.scoring_version == "talentlens-scoring-v1.2"
    assert scores_1.scoring_config["alpha"] == 0.8
    assert scores_1.scoring_config["beta"] == 0.2

    # Test 2: Alpha 0.5, Beta 0.5 (Experimental alternate)
    scores_2 = engine.calculate_scores(assessments, requirements, potential_payload, alpha=0.5, beta=0.5)
    # Overall = 0.5 * 100 + 0.5 * 50 = 75.0
    assert scores_2.overall_score == 75.0


def test_deterministic_ranking_tie_breaking():
    engine = ScoringEngine()

    candidates = [
        {"candidate_id": "cand-C", "overall_score": 85.0, "direct_fit_score": 80.0, "evidence_coverage": 80.0},
        {"candidate_id": "cand-B", "overall_score": 90.0, "direct_fit_score": 90.0, "evidence_coverage": 90.0},
        {"candidate_id": "cand-A", "overall_score": 85.0, "direct_fit_score": 82.0, "evidence_coverage": 80.0},  # Tied with C on overall, but higher direct fit!
        {"candidate_id": "cand-D", "overall_score": None, "direct_fit_score": None, "evidence_coverage": 0.0},    # Missing evidence -> ranked last!
    ]

    ranked = engine.rank_candidates(candidates)

    # Rank 1: cand-B (90.0)
    assert ranked[0]["candidate_id"] == "cand-B"
    assert ranked[0]["rank"] == 1

    # Rank 2: cand-A (85.0 overall, 82.0 direct fit)
    assert ranked[1]["candidate_id"] == "cand-A"
    assert ranked[1]["rank"] == 2

    # Rank 3: cand-C (85.0 overall, 80.0 direct fit)
    assert ranked[2]["candidate_id"] == "cand-C"
    assert ranked[2]["rank"] == 3

    # Rank 4: cand-D (None -> placed last)
    assert ranked[3]["candidate_id"] == "cand-D"
    assert ranked[3]["rank"] == 4


def test_tie_breaking_full_cascade():
    """Tests the complete 4-tier tie-breaking cascade:

    overall_score -> direct_fit_score -> evidence_coverage -> candidate_id
    """
    engine = ScoringEngine()

    candidates = [
        {"candidate_id": "cand-Z", "overall_score": 80.0, "direct_fit_score": 75.0, "evidence_coverage": 80.0},
        {"candidate_id": "cand-Y", "overall_score": 80.0, "direct_fit_score": 75.0, "evidence_coverage": 90.0},  # Wins over Z by coverage!
        {"candidate_id": "cand-X", "overall_score": 80.0, "direct_fit_score": 78.0, "evidence_coverage": 60.0},  # Wins over Y and Z by direct fit!
        {"candidate_id": "cand-W2", "overall_score": 80.0, "direct_fit_score": 75.0, "evidence_coverage": 90.0}, # Tied with Y on all 3 -> W2 beats Y by ID!
    ]

    ranked = engine.rank_candidates(candidates)

    assert ranked[0]["candidate_id"] == "cand-X"   # Higher direct fit (78.0)
    assert ranked[1]["candidate_id"] == "cand-W2"  # Tied with Y on all 3, but "cand-W2" < "cand-Y" alphabetically
    assert ranked[2]["candidate_id"] == "cand-Y"
    assert ranked[3]["candidate_id"] == "cand-Z"   # Lower coverage (80.0 vs 90.0)
