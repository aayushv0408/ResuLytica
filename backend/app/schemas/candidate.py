from datetime import datetime
from typing import Optional, Dict, Any
from pydantic import BaseModel


class CandidateResponse(BaseModel):
    id: str
    job_id: str
    display_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CandidateDetailResponse(CandidateResponse):
    profile_json: Optional[Dict[str, Any]] = None
    parsed_resume_text: Optional[str] = None
