import re
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional, Tuple


@dataclass
class ValidationResult:
    is_valid: bool
    validation_status: str  # "VALIDATED" or "FAILED_UNGROUNDED"
    char_start: Optional[int] = None
    char_end: Optional[int] = None
    page_number: Optional[int] = None
    chunk_id: Optional[str] = None
    match_confidence: float = 0.0
    failure_reason: Optional[str] = None


@dataclass
class AssessmentValidationReport:
    requirement_id: str
    is_fully_grounded: bool
    validation_status: str  # "VALIDATED" or "FAILED_UNGROUNDED"
    match_status: str
    match_score: Optional[float]
    explanation: str
    validated_evidence: List[Dict[str, Any]] = field(default_factory=list)
    anomalies: List[str] = field(default_factory=list)
    requires_human_review: bool = False


class EvidenceValidator:
    """Validates that extracted LLM evidence quotes are grounded in canonical resume text
    and adhere strictly to source ID candidate provenance boundaries."""

    def __init__(self, fuzzy_threshold: float = 0.85):
        self.fuzzy_threshold = fuzzy_threshold

    def validate_quote(
        self,
        quote_text: str,
        canonical_text: str,
        chunks: Optional[List[dict]] = None,
        claimed_chunk_id: Optional[str] = None,
    ) -> ValidationResult:
        """Validate a single evidence quote against canonical resume text and chunks."""
        if not quote_text or not quote_text.strip():
            return ValidationResult(
                is_valid=False,
                validation_status="FAILED_UNGROUNDED",
                failure_reason="Empty or null quote provided",
            )

        if not canonical_text or not canonical_text.strip():
            return ValidationResult(
                is_valid=False,
                validation_status="FAILED_UNGROUNDED",
                failure_reason="Canonical resume text is empty",
            )

        # Source ID Provenance Check: If claimed_chunk_id is provided, verify it belongs to candidate's chunks
        if claimed_chunk_id and chunks is not None:
            valid_chunk_ids = {ch.get("id") for ch in chunks if ch.get("id")}
            if claimed_chunk_id not in valid_chunk_ids:
                return ValidationResult(
                    is_valid=False,
                    validation_status="FAILED_UNGROUNDED",
                    chunk_id=claimed_chunk_id,
                    failure_reason=(
                        f"Claimed source ID '{claimed_chunk_id}' does not belong to candidate's document chunks "
                        "(rejected: invalid source ID / cross-candidate reference)."
                    ),
                )

        clean_quote = quote_text.strip()

        # Step 1: Exact substring match
        idx = canonical_text.find(clean_quote)
        if idx != -1:
            char_start = idx
            char_end = idx + len(clean_quote)
            page_num, chunk_id = self._locate_chunk_and_page(
                char_start, char_end, chunks, claimed_chunk_id
            )
            return ValidationResult(
                is_valid=True,
                validation_status="VALIDATED",
                char_start=char_start,
                char_end=char_end,
                page_number=page_num,
                chunk_id=chunk_id or claimed_chunk_id,
                match_confidence=1.0,
            )

        # Step 2: Case-insensitive match
        idx_lower = canonical_text.lower().find(clean_quote.lower())
        if idx_lower != -1:
            char_start = idx_lower
            char_end = idx_lower + len(clean_quote)
            page_num, chunk_id = self._locate_chunk_and_page(
                char_start, char_end, chunks, claimed_chunk_id
            )
            return ValidationResult(
                is_valid=True,
                validation_status="VALIDATED",
                char_start=char_start,
                char_end=char_end,
                page_number=page_num,
                chunk_id=chunk_id or claimed_chunk_id,
                match_confidence=0.98,
            )

        # Step 3: Normalized whitespace match
        norm_quote = re.sub(r"\s+", " ", clean_quote)
        norm_canonical = re.sub(r"\s+", " ", canonical_text)
        idx_norm = norm_canonical.lower().find(norm_quote.lower())

        if idx_norm != -1:
            ratio = idx_norm / max(1, len(norm_canonical))
            approx_start = int(ratio * len(canonical_text))
            approx_end = approx_start + len(clean_quote)
            page_num, chunk_id = self._locate_chunk_and_page(
                approx_start, approx_end, chunks, claimed_chunk_id
            )
            return ValidationResult(
                is_valid=True,
                validation_status="VALIDATED",
                char_start=approx_start,
                char_end=approx_end,
                page_number=page_num,
                chunk_id=chunk_id or claimed_chunk_id,
                match_confidence=0.92,
            )

        # Step 4: Fuzzy sequence match on chunks
        best_ratio = 0.0
        best_chunk = None

        if chunks:
            for ch in chunks:
                ch_text = ch.get("chunk_text", "")
                matcher = SequenceMatcher(
                    None, clean_quote.lower(), ch_text.lower()
                )
                ratio = matcher.quick_ratio()
                if ratio > best_ratio:
                    best_ratio = ratio
                    best_chunk = ch

        if best_ratio >= self.fuzzy_threshold and best_chunk:
            return ValidationResult(
                is_valid=True,
                validation_status="VALIDATED",
                char_start=best_chunk.get("char_start"),
                char_end=best_chunk.get("char_end"),
                page_number=best_chunk.get("page_number", 1),
                chunk_id=best_chunk.get("id"),
                match_confidence=round(best_ratio, 2),
            )

        return ValidationResult(
            is_valid=False,
            validation_status="FAILED_UNGROUNDED",
            match_confidence=round(best_ratio, 2),
            failure_reason="Quote could not be grounded in candidate resume text (hallucinated quote)",
        )

    def validate_assessment_evidence(
        self,
        assessment: Dict[str, Any],
        canonical_text: str,
        chunks: Optional[List[dict]] = None,
        document_id: Optional[str] = None,
    ) -> AssessmentValidationReport:
        """Validates all evidence citations within a single requirement assessment."""
        req_id = str(assessment.get("requirement_id", ""))
        match_status = assessment.get("match_status", "INSUFFICIENT_INFORMATION")
        match_score = assessment.get("match_score")
        explanation = assessment.get("explanation", "")
        raw_evidence = assessment.get("evidence", []) or []

        validated_evidence: List[Dict[str, Any]] = []
        anomalies: List[str] = []
        has_invalid_quote = False
        valid_quote_count = 0

        for ev in raw_evidence:
            quote = ev.get("quote_text", "")
            claimed_chunk = ev.get("chunk_id")

            val_res = self.validate_quote(
                quote_text=quote,
                canonical_text=canonical_text,
                chunks=chunks,
                claimed_chunk_id=claimed_chunk,
            )

            if not val_res.is_valid:
                has_invalid_quote = True
                anomalies.append(f"UNGROUNDED_QUOTE: {val_res.failure_reason}")
            else:
                valid_quote_count += 1

            validated_evidence.append(
                {
                    "id": ev.get("id"),
                    "quote_text": quote,
                    "validation_status": val_res.validation_status,
                    "failure_reason": val_res.failure_reason,
                    "page_number": val_res.page_number or ev.get("page_number", 1),
                    "char_start": val_res.char_start or ev.get("char_start"),
                    "char_end": val_res.char_end or ev.get("char_end"),
                    "chunk_id": val_res.chunk_id or claimed_chunk,
                    "document_id": document_id,
                }
            )

        # Unsupported Claim Check:
        # If the LLM asserted SUPPORTED or PARTIALLY_SUPPORTED without providing any verifiable evidence
        is_unsupported_claim = False
        if match_status in ("SUPPORTED", "PARTIALLY_SUPPORTED") and valid_quote_count == 0:
            is_unsupported_claim = True
            anomalies.append("UNSUPPORTED_CLAIM: Match claimed without valid supporting evidence quotes.")

        # Determine overall assessment validation status
        if has_invalid_quote or is_unsupported_claim:
            assessment_val_status = "FAILED_UNGROUNDED"
            requires_review = True
            # Adjust match score for ungrounded claims to prevent inflated scores
            adjusted_score = 0.0 if is_unsupported_claim else (match_score or 0.0) * 0.5
            cleaned_explanation = (
                f"[UNGROUNDED EVIDENCE] Candidate assessment could not be fully grounded in resume text. "
                f"Original claim: {explanation}"
            )
        else:
            assessment_val_status = "VALIDATED"
            requires_review = False
            adjusted_score = match_score
            cleaned_explanation = explanation

        return AssessmentValidationReport(
            requirement_id=req_id,
            is_fully_grounded=not has_invalid_quote and not is_unsupported_claim,
            validation_status=assessment_val_status,
            match_status=match_status,
            match_score=adjusted_score,
            explanation=cleaned_explanation,
            validated_evidence=validated_evidence,
            anomalies=anomalies,
            requires_human_review=requires_review,
        )

    def _locate_chunk_and_page(
        self,
        char_start: int,
        char_end: int,
        chunks: Optional[List[dict]],
        claimed_chunk_id: Optional[str] = None,
    ) -> Tuple[int, Optional[str]]:
        if not chunks:
            return 1, claimed_chunk_id

        # If claimed_chunk_id matches, check it first
        if claimed_chunk_id:
            for ch in chunks:
                if ch.get("id") == claimed_chunk_id:
                    return ch.get("page_number", 1), claimed_chunk_id

        for ch in chunks:
            c_start = ch.get("char_start", 0)
            c_end = ch.get("char_end", 0)
            if c_start <= char_start and char_end <= c_end:
                return ch.get("page_number", 1), ch.get("id")

        for ch in chunks:
            if ch.get("char_start", 0) <= char_start <= ch.get("char_end", 0):
                return ch.get("page_number", 1), ch.get("id")

        return 1, claimed_chunk_id
