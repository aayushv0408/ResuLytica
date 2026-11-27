from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional


@dataclass
class UncertaintyFlag:
    code: str
    severity: str  # "HIGH", "MEDIUM", "LOW"
    message: str
    recommended_human_action: str


@dataclass
class UncertaintyAnalysisResult:
    reliability_level: str  # "HIGH", "MEDIUM", "LOW"
    review_required: bool
    flags: List[Dict[str, str]] = field(default_factory=list)
    diagnostics: Dict[str, Any] = field(default_factory=dict)


class UncertaintyEngine:
    """Evaluates candidate screening uncertainty, parse integrity, evidence gaps,

    and assessment reliability without secretly penalizing suitability scores.
    """

    def analyze(
        self,
        assessments: List[Dict[str, Any]],
        requirements: List[Dict[str, Any]],
        scores: Dict[str, Any],
        parse_status: str = "PARSED",
    ) -> UncertaintyAnalysisResult:
        flags: List[Dict[str, str]] = []
        ungrounded_count = 0
        invalid_source_count = 0
        unsupported_claims_count = 0
        missing_mandatory_count = 0
        insufficient_info_count = 0
        contradicted_count = 0
        parsing_problem_count = 0

        # Build requirement metadata lookup
        req_lookup: Dict[str, Dict[str, Any]] = {}
        for r in requirements:
            req_id = str(r.get("id") or r.get("requirement_id"))
            req_lookup[req_id] = r

        # Inspect assessments
        for a in assessments:
            req_id = str(a.get("requirement_id"))
            r_meta = req_lookup.get(req_id, {})
            is_mandatory = r_meta.get("mandatory", False)
            match_status = a.get("match_status")
            val_status = a.get("validation_status")
            anomalies = a.get("anomalies", [])

            # 1. Grounding and source checks
            if val_status == "FAILED_UNGROUNDED":
                ungrounded_count += 1
                if not anomalies:
                    flags.append(
                        {
                            "code": "FAILED_QUOTE_VALIDATION",
                            "severity": "HIGH",
                            "message": f"Quote for requirement '{r_meta.get('skill_name', req_id)}' could not be grounded in resume text (hallucinated quote).",
                            "recommended_human_action": "Inspect resume directly to confirm if skill is mentioned.",
                        }
                    )
                else:
                    for anomaly in anomalies:
                        if "INVALID_SOURCE_ID" in anomaly or "cross-candidate" in anomaly.lower():
                            invalid_source_count += 1
                            flags.append(
                                {
                                    "code": "INVALID_CITATION",
                                    "severity": "HIGH",
                                    "message": f"Citation for requirement '{r_meta.get('skill_name', req_id)}' cites a source ID outside candidate's document chunks.",
                                    "recommended_human_action": "Verify original resume text manually before proceeding.",
                                }
                            )
                        elif "UNSUPPORTED_CLAIM" in anomaly:
                            unsupported_claims_count += 1
                            flags.append(
                                {
                                    "code": "UNSUPPORTED_CLAIM",
                                    "severity": "HIGH",
                                    "message": f"Requirement '{r_meta.get('skill_name', req_id)}' was claimed as matching without verifiable quote evidence.",
                                    "recommended_human_action": "Probe candidate on this requirement during technical interview.",
                                }
                            )
                        else:
                            flags.append(
                                {
                                    "code": "FAILED_QUOTE_VALIDATION",
                                    "severity": "HIGH",
                                    "message": f"Quote for requirement '{r_meta.get('skill_name', req_id)}' could not be grounded in resume text (hallucinated quote).",
                                    "recommended_human_action": "Inspect resume directly to confirm if skill is mentioned.",
                                }
                            )

            # 2. Conflicting information (explicit contradiction)
            if match_status == "CONTRADICTED":
                contradicted_count += 1
                flags.append(
                    {
                        "code": "CONFLICTING_INFORMATION",
                        "severity": "HIGH",
                        "message": f"Resume contains explicit statements contradicting requirement '{r_meta.get('skill_name', req_id)}'.",
                        "recommended_human_action": "Review contradictory evidence in candidate profile.",
                    }
                )

            # 3. Mandatory requirement check
            if is_mandatory:
                if match_status in ["CONTRADICTED", "INSUFFICIENT_INFORMATION", "PARSING_PROBLEM"]:
                    missing_mandatory_count += 1
                    flags.append(
                        {
                            "code": "MISSING_MANDATORY_REQUIREMENTS",
                            "severity": "HIGH",
                            "message": f"Mandatory requirement '{r_meta.get('skill_name', req_id)}' lacks verified evidence or is contradicted.",
                            "recommended_human_action": "Recruiter policy review required before shortlisting.",
                        }
                    )

            if match_status == "INSUFFICIENT_INFORMATION":
                insufficient_info_count += 1
            elif match_status == "PARSING_PROBLEM":
                parsing_problem_count += 1

        # 4. Document parse integrity
        if parse_status in ("PARSE_ERROR", "SCANNED_NEEDS_OCR"):
            flags.append(
                {
                    "code": "PARSING_FAILURES",
                    "severity": "HIGH",
                    "message": "Resume parsing encountered structural errors or requires OCR transcription.",
                    "recommended_human_action": "Check uploaded document format or upload a clean text PDF.",
                }
            )

        # 5. Low evidence coverage check
        total_reqs = max(1, len(requirements))
        evidence_cov = float(scores.get("evidence_coverage") or 0.0)
        overall_score = scores.get("overall_score")

        if evidence_cov < 35.0:
            flags.append(
                {
                    "code": "LOW_EVIDENCE_COVERAGE",
                    "severity": "HIGH" if overall_score and overall_score >= 60.0 else "MEDIUM",
                    "message": f"Candidate only has {evidence_cov:.1f}% verified evidence coverage across approved requirements.",
                    "recommended_human_action": "Candidate profile contains substantial unproven gaps.",
                }
            )
        elif evidence_cov < 50.0:
            flags.append(
                {
                    "code": "LOW_EVIDENCE_COVERAGE",
                    "severity": "MEDIUM",
                    "message": f"Evidence coverage is moderate ({evidence_cov:.1f}%). Several requirements lack documented evidence.",
                    "recommended_human_action": "Use potential fit questions to verify adjacent competencies.",
                }
            )

        # 6. Statistical anomaly: high score but low evidence coverage
        if overall_score and overall_score >= 70.0 and evidence_cov < 45.0:
            flags.append(
                {
                    "code": "HIGH_SCORE_LOW_EVIDENCE",
                    "severity": "MEDIUM",
                    "message": f"Candidate scored {overall_score:.1f}% but only has {evidence_cov:.1f}% verified evidence coverage.",
                    "recommended_human_action": "Ensure potential fit is not being mistaken for proven direct experience.",
                }
            )

        # 7. Ambiguous requirements or high missing ratio
        unknown_ratio = (insufficient_info_count + parsing_problem_count) / total_reqs
        if unknown_ratio >= 0.35:
            flags.append(
                {
                    "code": "AMBIGUOUS_REQUIREMENTS",
                    "severity": "MEDIUM",
                    "message": f"{int(unknown_ratio * 100)}% of requirements lack clear evidence or have parsing ambiguities.",
                    "recommended_human_action": "Review requirement wording or consider broadening search criteria.",
                }
            )

        # Determine Reliability Level (transparent deterministic rules)
        has_critical = any(f["severity"] == "HIGH" for f in flags)
        has_medium = any(f["severity"] == "MEDIUM" for f in flags)

        if ungrounded_count > 0 or parse_status in ("PARSE_ERROR", "SCANNED_NEEDS_OCR") or evidence_cov < 35.0 or missing_mandatory_count > 0:
            reliability_level = "LOW"
            review_required = True
        elif has_critical or has_medium or unknown_ratio >= 0.30:
            reliability_level = "MEDIUM"
            review_required = True
        else:
            reliability_level = "HIGH"
            review_required = False

        diagnostics = {
            "ungrounded_quotes_count": ungrounded_count,
            "invalid_source_count": invalid_source_count,
            "unsupported_claims_count": unsupported_claims_count,
            "missing_mandatory_count": missing_mandatory_count,
            "insufficient_information_count": insufficient_info_count,
            "contradicted_count": contradicted_count,
            "parsing_problems_count": parsing_problem_count,
            "unknown_ratio": round(unknown_ratio, 2),
            "parse_status": parse_status,
            "evidence_coverage": evidence_cov,
            "suitability_multiplier_applied": False,  # Strict TRD rule: suitability is NEVER multiplied by reliability
            "confidence_band": (
                "+/- 3%"
                if reliability_level == "HIGH"
                else "+/- 8%"
                if reliability_level == "MEDIUM"
                else "+/- 18%"
            ),
        }

        return UncertaintyAnalysisResult(
            reliability_level=reliability_level,
            review_required=review_required,
            flags=flags,
            diagnostics=diagnostics,
        )
