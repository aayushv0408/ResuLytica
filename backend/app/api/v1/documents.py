import logging
from typing import List
from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, validate_job_access
from app.core.errors import NotFoundException
from app.db.models.document import Document
from app.db.models.job import Job
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.document import DocumentResponse, DocumentUploadStatusResponse
from app.services.document_service import DocumentService

logger = logging.getLogger("talentlens.api.documents")
router = APIRouter()
doc_service = DocumentService()


@router.post(
    "/{job_id}/resumes/upload",
    response_model=DocumentUploadStatusResponse,
    summary="Batch upload resume files (PDF, DOCX, TXT) with individual parse status",
)
async def upload_resumes(
    job_id: str,
    files: List[UploadFile] = File(...),
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload multiple resume documents in a batch, extracting text and metadata per file."""
    uploaded_docs = []
    successful = 0
    failed = 0

    for file in files:
        file_bytes = await file.read()
        try:
            doc = await doc_service.process_resume_upload(
                job_id=job.id,
                file_bytes=file_bytes,
                filename=file.filename or "uploaded_resume",
                mime_type=file.content_type,
                session=db,
            )
            if doc.parse_status == "PARSED":
                successful += 1
            else:
                failed += 1
            uploaded_docs.append(doc)
        except Exception as e:
            logger.error(f"Error processing file {file.filename}: {e}")
            failed += 1

    return DocumentUploadStatusResponse(
        total_uploaded=len(uploaded_docs),
        successful_parses=successful,
        failed_parses=failed,
        documents=[DocumentResponse.model_validate(d) for d in uploaded_docs],
    )


@router.post(
    "/{job_id}/documents/{document_id}/retry",
    response_model=DocumentResponse,
    summary="Retry parsing and chunking for a previously failed document",
)
async def retry_document_processing(
    job_id: str,
    document_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = await doc_service.retry_failed_document(
        job_id=job.id,
        document_id=document_id,
        session=db,
        enable_ocr=True,
    )
    return DocumentResponse.model_validate(doc)


@router.get(
    "/{job_id}/documents/{document_id}/status",
    response_model=DocumentResponse,
    summary="Get parsing and chunking status for a specific document",
)
async def get_document_status(
    job_id: str,
    document_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Document).where(
        Document.id == document_id, Document.job_id == job.id
    )
    res = await db.execute(stmt)
    doc = res.scalars().first()
    if not doc:
        raise NotFoundException("Document not found in this job workspace", "DOCUMENT_NOT_FOUND")
    return DocumentResponse.model_validate(doc)


@router.get(
    "/{job_id}/documents",
    response_model=List[DocumentResponse],
    summary="List all uploaded documents for this job workspace",
)
async def list_documents(
    job_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    docs = await doc_service.list_documents_for_job(job.id, db)
    return [DocumentResponse.model_validate(d) for d in docs]
