from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class ExportRequest(BaseModel):
    screening_run_id: str
    workbook_type: str = Field(
        "DETAILED",
        description="DETAILED (7 sheets) or CONTACT_LIST (compact)",
    )
    scope: str = Field(
        "ALL",
        description="ALL, SHORTLISTED, FLAGGED, or FILTERED",
    )
    candidate_ids: Optional[List[str]] = Field(
        None,
        description="Explicit list of candidate IDs if scope is FILTERED",
    )
    include_contact_info: bool = Field(
        True,
        description="Whether to include candidate email, phone, and social links",
    )


class ExportPreviewResponse(BaseModel):
    screening_run_id: str
    workbook_type: str
    scope: str
    candidate_count: int
    included_sheets: List[str]
    has_contact_info: bool
