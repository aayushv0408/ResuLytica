from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel


class EvidenceItemResponse(BaseModel):
    id: str
    document_id: str
    chunk_id: Optional[str] = None
    page_number: Optional[int] = None
    section_name: Optional[str] = None
    char_start: Optional[int] = None
    char_end: Optional[int] = None
    quote_text: str
    validation_status: str

    class Config:
        from_attributes = True


class RequirementAssessmentResponse(BaseModel):
    id: str
    requirement_id: str
    requirement_text: Optional[str] = None
    requirement_weight: Optional[float] = None
    mandatory: Optional[bool] = False
    match_score: Optional[float] = None
    match_status: str
    explanation: str
    validation_status: str
    uncertainty_json: Optional[Dict[str, Any]] = None
    evidence: List[EvidenceItemResponse] = []

    class Config:
        from_attributes = True
