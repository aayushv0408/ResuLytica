from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from app.schemas.assessment import RequirementAssessmentResponse


class ScreeningRunCreate(BaseModel):
    alpha: float = Field(0.80, ge=0.0, le=1.0, description="Weight of Direct Fit")
    beta: float = Field(0.20, ge=0.0, le=1.0, description="Weight of Potential Fit")
    model_provider: Optional[str] = "gemini"
    model_name: Optional[str] = "gemini-2.5-flash"


class CandidateRunResultResponse(BaseModel):
    id: str
    screening_run_id: str
    candidate_id: str
    candidate_name: Optional[str] = None
    candidate_email: Optional[str] = None
    rank: Optional[int] = None
    overall_score: Optional[float] = None
    direct_fit_score: Optional[float] = None
    potential_fit_score: Optional[float] = None
    evidence_coverage: Optional[float] = None
    reliability_level: str
    screening_status: str
    review_required: bool
    recruiter_decision: str = "NOT_REVIEWED"
    recruiter_notes: Optional[str] = None

    class Config:
        from_attributes = True


class CandidateDossierResponse(CandidateRunResultResponse):
    assessments: List[RequirementAssessmentResponse] = []
    potential_analysis: Optional[Dict[str, Any]] = None
    diagnostics: Optional[Dict[str, Any]] = None
    parsed_resume_text: Optional[str] = None


class ScreeningRunResponse(BaseModel):
    id: str
    job_id: str
    requirement_version_id: str
    run_number: int
    status: str
    scoring_config: Dict[str, Any]
    model_provider: str
    model_name: str
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    total_candidates: int = 0
    shortlisted_count: int = 0
    flagged_count: int = 0
    results: List[CandidateRunResultResponse] = []

    class Config:
        from_attributes = True
