from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class RecruiterDecisionCreate(BaseModel):
    decision: str = Field(
        ...,
        description="Decision: NOT_REVIEWED, SHORTLISTED, NOT_SHORTLISTED, FLAGGED_FOR_REVIEW",
    )
    notes: Optional[str] = None
    override_reason: Optional[str] = None


class RecruiterDecisionResponse(BaseModel):
    id: str
    job_id: str
    screening_run_id: str
    candidate_id: str
    decision: str
    notes: Optional[str] = None
    reviewer_user_id: str
    override_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
