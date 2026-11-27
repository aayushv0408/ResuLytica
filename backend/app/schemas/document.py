from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class DocumentResponse(BaseModel):
    id: str
    job_id: str
    candidate_id: Optional[str] = None
    document_type: str
    original_filename: str
    content_hash: str
    mime_type: str
    size_bytes: int
    parse_status: str
    created_at: datetime

    class Config:
        from_attributes = True


class DocumentUploadStatusResponse(BaseModel):
    total_uploaded: int
    successful_parses: int
    failed_parses: int
    documents: list[DocumentResponse]
