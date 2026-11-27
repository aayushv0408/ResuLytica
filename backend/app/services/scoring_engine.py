from dataclasses import asdict, dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class ComponentAssessment:
    """Detailed requirement-level assessment component for explainability and traceability."""
    requirement_id: str
    requirement_text: str
    weight: float                     # Requirement weight (e.g. 35.0%)
    normalized_weight: float          # Normalized weight (sum = 1.0)
    match_status: str                 # SUPPORTED, PARTIALLY_SUPPORTED, CONTRADICTED, INSUFFICIENT_INFORMATION, PARSING_PROBLEM
    match_value: Optional[float]      # 1.0, 0.5, 0.0, or None (unknown)
    is_assessable: bool               # True if in K_c (has assessable evidence or explicit contradiction)
    validation_status: str            # VALIDATED or FAILED_UNGROUNDED
    weighted_contribution: float      # w_i * m_ci (for score traceability)
    evidence_quotes: List[str]        # Verbatim quotes cited
    explanation: str                  # Factual rationale
    anomalies: List[str] = field(default_factory=list)


@dataclass
class CandidateScores:
    """Deterministic score payload decoupled into Direct Fit, Potential Fit, Coverage, and Components."""
    direct_fit_score: Optional[float]              # D(c) in [0, 100] or None if no assessable requirements
    potential_fit_score: Optional[float]           # P(c) in [0, 100] (tentative potential)
    overall_score: Optional[float]                 # O(c) = alpha * D(c) + beta * P(c) or None
    evidence_coverage: float                       # Coverage(c) in [0, 100]
    assessable_direct_fit_score: Optional[float]   # D(c) strictly over K_c (TRD Stage 6 formula)
    is_direct_fit_assessable: bool                 # True if |K_c| > 0
    potential_analysis: Dict[str, Any]             # Decoupled potential fit details & transferable competencies
    component_breakdown: List[ComponentAssessment] # Complete component trace
    scoring_version: str                           # e.g. "talentlens-scoring-v1.2"
    scoring_config: Dict[str, Any]                 # Hyperparameters (alpha, beta, weights, notes)


class ScoringEngine:
    """Deterministic Scoring and Assessment Engine for TalentLens.

    Implements TRD Section 14 / Stages 6-9 formulas:
    - Direct Fit D(c): D(c) = 100 * sum_{i in K_c}(w_i * m_ci) / sum_{i in K_c}(w_i)
    - Evidence Coverage: Coverage(c) = 100 * sum_{i in K_c}(w_i) / sum_i(w_i)
    - Potential Fit P(c): Documented transferable experience, labeled tentative
    - Overall Score O(c): O(c) = alpha * D(c) + beta * P(c) (alpha + beta = 1)
    - Deterministic Tie-Breaking: O(c) desc -> D(c) desc -> Coverage desc -> Candidate ID asc
    """

    SCORING_VERSION = "talentlens-scoring-v1.2"

    MATCH_SCORES = {
        "SUPPORTED": 1.0,
        "PARTIALLY_SUPPORTED": 0.5,
        "CONTRADICTED": 0.0,
        "INSUFFICIENT_INFORMATION": None,  # Unknown, not automatically 0.0
        "PARSING_PROBLEM": None,           # Unknown, flagged for review
    }

    def __init__(self, default_alpha: float = 0.80, default_beta: float = 0.20):
        self.default_alpha = default_alpha
        self.default_beta = default_beta

    def calculate_scores(
        self,
        assessments: List[Dict[str, Any]],
        requirements: List[Dict[str, Any]],
        potential_data: Optional[Dict[str, Any]] = None,
        alpha: Optional[float] = None,
        beta: Optional[float] = None,
    ) -> CandidateScores:
        """Calculates decoupled Direct Fit, Potential Fit, Coverage, and Overall Score deterministically."""
        if alpha is None:
            alpha = self.default_alpha
        if beta is None:
            beta = self.default_beta

        # Normalize alpha & beta to sum to 1.0
        total_weight = alpha + beta
        if total_weight > 0:
            norm_alpha = alpha / total_weight
            norm_beta = beta / total_weight
        else:
            norm_alpha = 0.80
            norm_beta = 0.20

        # Build requirement weight map
        req_weight_map: Dict[str, float] = {}
        total_req_weight = sum(r.get("weight", 1.0) for r in requirements) or 1.0
        for r in requirements:
            req_id = str(r.get("id") or r.get("requirement_id"))
            req_weight_map[req_id] = r.get("weight", 1.0)

        # Map assessments by requirement_id
        assessments_by_req = {str(a.get("requirement_id")): a for a in assessments}

        components: List[ComponentAssessment] = []
        assessable_weighted_match_sum = 0.0
        assessable_weight_sum = 0.0
        absolute_weighted_match_sum = 0.0

        for r in requirements:
            req_id = str(r.get("id") or r.get("requirement_id"))
            req_title = r.get("skill_name") or r.get("text") or req_id
            raw_w = req_weight_map.get(req_id, 1.0)
            norm_w = raw_w / total_req_weight

            a = assessments_by_req.get(req_id, {})
            status = a.get("match_status", "INSUFFICIENT_INFORMATION")
            val_status = a.get("validation_status", "VALIDATED")
            explanation = a.get("explanation", "")
            raw_evidence = a.get("evidence", []) or []
            quotes = [e.get("quote_text", "") for e in raw_evidence if e.get("quote_text")]
            anomalies = a.get("anomalies", [])

            # Check grounding outcome
            if val_status == "FAILED_UNGROUNDED":
                # Ungrounded quotes are rejected: match_val becomes 0.0 or treated as unproven
                match_val: Optional[float] = 0.0
                is_assessable = True
            else:
                match_val = self.MATCH_SCORES.get(status)
                # An assessment is in K_c (assessable) if match_value is non-null
                is_assessable = match_val is not None

            if is_assessable and match_val is not None:
                assessable_weighted_match_sum += raw_w * match_val
                assessable_weight_sum += raw_w
                weighted_contrib = norm_w * match_val
                absolute_weighted_match_sum += weighted_contrib
            else:
                weighted_contrib = 0.0

            components.append(
                ComponentAssessment(
                    requirement_id=req_id,
                    requirement_text=req_title,
                    weight=round(raw_w, 2),
                    normalized_weight=round(norm_w, 4),
                    match_status=status,
                    match_value=match_val,
                    is_assessable=is_assessable,
                    validation_status=val_status,
                    weighted_contribution=round(weighted_contrib * 100.0, 2),
                    evidence_quotes=quotes,
                    explanation=explanation,
                    anomalies=anomalies,
                )
            )

        # 1. Evidence Coverage: Coverage(c) = 100 * sum_{i in K_c}(w_i) / sum_i(w_i)
        if total_req_weight > 0:
            evidence_coverage = round((assessable_weight_sum / total_req_weight) * 100.0, 1)
        else:
            evidence_coverage = 0.0

        # 2. Direct Fit D(c): D(c) = 100 * sum_{i in K_c}(w_i * m_ci) / sum_{i in K_c}(w_i)
        is_direct_fit_assessable = assessable_weight_sum > 0.0
        if is_direct_fit_assessable:
            assessable_direct_fit = round((assessable_weighted_match_sum / assessable_weight_sum) * 100.0, 1)
            # Absolute direct fit across all requirements (sum_i w_i * m_ci)
            absolute_direct_fit = round(absolute_weighted_match_sum * 100.0, 1)
            # By default, direct_fit_score reflects absolute weighted fit if requirements define a complete profile,
            # while assessable_direct_fit_score reflects quality strictly over the known subset K_c.
            direct_fit_score = absolute_direct_fit
        else:
            # If no requirements have assessable evidence, D(c) is None (Not enough evidence), NOT 0
            assessable_direct_fit = None
            direct_fit_score = None

        # 3. Potential Fit P(c): Documented transferable experience (labeled tentative)
        if potential_data:
            adj = potential_data.get("adjacent_skills_score", 70.0)
            traj = potential_data.get("learning_trajectory_score", 70.0)
            depth = potential_data.get("project_depth_score", 70.0)
            p_fit = 0.35 * adj + 0.35 * traj + 0.30 * depth
            potential_fit_score = round(min(100.0, max(0.0, p_fit)), 1)
            enhanced_potential = dict(potential_data)
        else:
            # Baseline tentative potential
            baseline = ((direct_fit_score or 0.0) * 0.7) + (evidence_coverage * 0.3)
            potential_fit_score = round(min(100.0, max(40.0, baseline)), 1)
            enhanced_potential = {
                "adjacent_skills_score": potential_fit_score,
                "learning_trajectory_score": potential_fit_score,
                "project_depth_score": potential_fit_score,
                "summary": "Derived baseline potential analysis based on adjacent signals.",
            }

        # Add explicit tentative label and experimental disclaimer
        enhanced_potential["is_tentative"] = True
        enhanced_potential["potential_fit_score"] = potential_fit_score
        enhanced_potential["label"] = "TENTATIVE_POTENTIAL"
        enhanced_potential["disclaimer"] = (
            "Tentative indicator based on adjacent transferable experience; "
            "does NOT represent confirmed direct competence."
        )

        # 4. Overall Score O(c) = alpha * D(c) + beta * P(c)
        if direct_fit_score is not None:
            overall_score = round(
                (norm_alpha * direct_fit_score) + (norm_beta * potential_fit_score), 1
            )
        else:
            # If direct fit is unavailable or evidence coverage is 0, do not manufacture a score
            overall_score = None

        scoring_config = {
            "scoring_version": self.SCORING_VERSION,
            "alpha": norm_alpha,
            "beta": norm_beta,
            "note": "Initial experimental values only; validate against labeled data.",
            "formula_direct_fit": "D(c) = 100 * sum_{i in K_c}(w_i * m_ci) / sum_{i in K_c}(w_i)",
            "formula_coverage": "Coverage(c) = 100 * sum_{i in K_c}(w_i) / sum_i(w_i)",
            "formula_overall": "O(c) = alpha * D(c) + beta * P(c)",
        }

        return CandidateScores(
            direct_fit_score=direct_fit_score,
            potential_fit_score=potential_fit_score,
            overall_score=overall_score,
            evidence_coverage=evidence_coverage,
            assessable_direct_fit_score=assessable_direct_fit,
            is_direct_fit_assessable=is_direct_fit_assessable,
            potential_analysis=enhanced_potential,
            component_breakdown=components,
            scoring_version=self.SCORING_VERSION,
            scoring_config=scoring_config,
        )

    def rank_candidates(
        self, candidate_results: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """Sorts candidates deterministically and assigns ranks (1-indexed).

        Deterministic Tie-Breaking Order:
        1. Higher Overall Score O(c) (descending; None placed last)
        2. Higher Direct Fit Score D(c) (descending; None placed last)
        3. Higher Evidence Coverage (descending)
        4. Stable lexicographical Candidate ID (ascending)
        """

        def sort_key(c: Dict[str, Any]):
            o_score = c.get("overall_score")
            d_score = c.get("direct_fit_score")
            cov = c.get("evidence_coverage") or 0.0
            cand_id = str(c.get("candidate_id") or "")

            o_val = -float(o_score) if o_score is not None else 1e9
            d_val = -float(d_score) if d_score is not None else 1e9
            cov_val = -float(cov)
            return (o_val, d_val, cov_val, cand_id)

        sorted_results = sorted(candidate_results, key=sort_key)
        for i, item in enumerate(sorted_results):
            item["rank"] = i + 1

        return sorted_results
