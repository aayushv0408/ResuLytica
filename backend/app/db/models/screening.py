import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class ScreeningRun(Base):
    __tablename__ = "screening_runs"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    job_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("jobs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    requirement_version_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("job_requirement_versions.id"),
        nullable=False,
        index=True,
    )
    run_number: Mapped[int] = mapped_column(
        Integer,
        default=1,
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(50),
        default="QUEUED",  # QUEUED, PROCESSING, COMPLETED, FAILED
        nullable=False,
    )
    scoring_config_json: Mapped[dict] = mapped_column(
        JSON,
        nullable=False,  # e.g. {"alpha": 0.8, "beta": 0.2, ...}
    )
    model_provider: Mapped[str] = mapped_column(
        String(50),
        default="gemini",
        nullable=False,
    )
    model_name: Mapped[str] = mapped_column(
        String(100),
        default="gemini-2.5-flash",
        nullable=False,
    )
    prompt_version: Mapped[str] = mapped_column(
        String(50),
        default="1.0.0",
        nullable=False,
    )
    pipeline_version: Mapped[str] = mapped_column(
        String(50),
        default="1.0.0",
        nullable=False,
    )
    started_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    created_by: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("users.id"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    job = relationship("Job", back_populates="screening_runs")
    requirement_version = relationship("JobRequirementVersion", back_populates="screening_runs")
    candidate_results = relationship(
        "CandidateRunResult",
        back_populates="screening_run",
        cascade="all, delete-orphan",
        order_by="CandidateRunResult.rank",
    )
    decisions = relationship("RecruiterDecision", back_populates="screening_run", cascade="all, delete-orphan")


class CandidateRunResult(Base):
    __tablename__ = "candidate_run_results"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    screening_run_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("screening_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    candidate_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    direct_fit_score: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )
    potential_fit_score: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )
    overall_score: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )
    evidence_coverage: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )
    reliability_level: Mapped[str] = mapped_column(
        String(20),
        default="HIGH",  # HIGH, MEDIUM, LOW
        nullable=False,
    )
    screening_status: Mapped[str] = mapped_column(
        String(50),
        default="COMPLETED",  # PENDING, PROCESSING, COMPLETED, NEEDS_REVIEW, PROCESSING_FAILED
        nullable=False,
    )
    review_required: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False,
    )
    rank: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    screening_run = relationship("ScreeningRun", back_populates="candidate_results")
    candidate = relationship("Candidate", back_populates="run_results")
    assessments = relationship(
        "RequirementAssessment",
        back_populates="candidate_run_result",
        cascade="all, delete-orphan",
    )


class RequirementAssessment(Base):
    __tablename__ = "requirement_assessments"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    candidate_run_result_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("candidate_run_results.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    requirement_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        index=True,
    )
    match_score: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,  # 1.0 (Supported), 0.5 (Partially), 0.0 (Contradicted), None (Unknown)
    )
    match_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,  # SUPPORTED, PARTIALLY_SUPPORTED, CONTRADICTED, INSUFFICIENT_INFORMATION, PARSING_PROBLEM
    )
    explanation: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    validation_status: Mapped[str] = mapped_column(
        String(50),
        default="VALIDATED",  # VALIDATED, FAILED_UNGROUNDED
        nullable=False,
    )
    uncertainty_json: Mapped[Optional[dict]] = mapped_column(
        JSON,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    candidate_run_result = relationship("CandidateRunResult", back_populates="assessments")
    evidence_items = relationship(
        "EvidenceItem",
        back_populates="assessment",
        cascade="all, delete-orphan",
    )


class EvidenceItem(Base):
    __tablename__ = "evidence_items"

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    requirement_assessment_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("requirement_assessments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False,
    )
    chunk_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey("document_chunks.id", ondelete="SET NULL"),
        nullable=True,
    )
    page_number: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )
    section_name: Mapped[Optional[str]] = mapped_column(
        String(100),
        nullable=True,
    )
    char_start: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )
    char_end: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )
    quote_text: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    validation_status: Mapped[str] = mapped_column(
        String(50),
        default="VALIDATED",  # VALIDATED, FAILED_UNGROUNDED
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    # Relationships
    assessment = relationship("RequirementAssessment", back_populates="evidence_items")
