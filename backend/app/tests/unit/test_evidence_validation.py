import pytest
from app.services.evidence_validator import EvidenceValidator


def test_exact_evidence_grounding():
    validator = EvidenceValidator()
    resume_text = (
        "Alice Smith\n"
        "Senior Software Engineer\n"
        "Engineered scalable microservices using FastAPI and PostgreSQL handling 25,000 req/sec."
    )

    quote = "Engineered scalable microservices using FastAPI and PostgreSQL"
    result = validator.validate_quote(quote_text=quote, canonical_text=resume_text)

    assert result.is_valid is True
    assert result.validation_status == "VALIDATED"
    assert result.char_start is not None
    assert result.match_confidence == 1.0


def test_hallucinated_quote_rejected():
    validator = EvidenceValidator()
    resume_text = (
        "Bob Jones\n"
        "Frontend Engineer\n"
        "Built user interfaces with React, Next.js, and Tailwind CSS."
    )

    # Completely fabricated quote never stated in Bob's resume
    quote = "Led Kubernetes multi-cluster deployment on AWS with Terraform."
    result = validator.validate_quote(quote_text=quote, canonical_text=resume_text)

    assert result.is_valid is False
    assert result.validation_status == "FAILED_UNGROUNDED"
    assert result.match_confidence < 0.5
