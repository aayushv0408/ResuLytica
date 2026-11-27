import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, model_validator


class RequirementItem(BaseModel):
    id: Optional[str] = Field(None, description="Unique requirement ID (e.g. req-001)")
    text: Optional[str] = Field(None, description="Wording of the requirement")
    skill_name: Optional[str] = Field(None, description="Legacy/alias for requirement text")
    category: str = Field(
        "REQUIRED",
        description="Category: REQUIRED, PREFERRED, EXPERIENCE, EDUCATION_CERT, DOMAIN, SKILL",
    )
    weight: float = Field(
        ...,
        ge=0.0,
        description="Weight of the requirement (must be non-negative)",
    )
    mandatory: bool = Field(
        False,
        description="Whether this requirement is mandatory",
    )
    acceptance_criteria: Optional[str] = Field(
        None,
        description="Detailed guidance for assessing candidate evidence",
    )
    description: Optional[str] = Field(
        None,
        description="Legacy/alias for acceptance criteria",
    )

    @model_validator(mode="before")
    @classmethod
    def populate_defaults(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("text") and data.get("skill_name"):
                data["text"] = data["skill_name"]
            if not data.get("acceptance_criteria") and data.get("description"):
                data["acceptance_criteria"] = data["description"]
            if not data.get("id"):
                data["id"] = f"req-{uuid.uuid4().hex[:6]}"
        return data


class RequirementsUpdateRequest(BaseModel):
    requirements: List[RequirementItem] = Field(..., min_length=1)

    @model_validator(mode="after")
    def validate_and_normalize_weights(self):
        total_weight = sum(r.weight for r in self.requirements)
        if total_weight <= 0:
            raise ValueError("Total weight of requirements must be strictly positive.")
        # Auto-normalize weights to sum to 100%
        for r in self.requirements:
            r.weight = round((r.weight / total_weight) * 100.0, 2)
        return self


class JobCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    department: Optional[str] = Field(None, max_length=100)
    jd_raw_text: Optional[str] = None


class JobUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=255)
    department: Optional[str] = Field(None, max_length=100)
    jd_raw_text: Optional[str] = None
    status: Optional[str] = None


class JobResponse(BaseModel):
    id: str
    job_code: str
    title: str
    department: Optional[str]
    status: str
    candidate_count: int = 0
    shortlisted_count: int = 0
    flagged_count: int = 0
    latest_run_status: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class JobRequirementVersionResponse(BaseModel):
    id: str
    job_id: str
    version_number: int
    source_jd_hash: str
    requirements: List[RequirementItem]
    weights: Dict[str, float]
    approved_at: datetime
    is_active: bool = True

    class Config:
        from_attributes = True
