from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, validate_job_access
from app.db.models.job import Job
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.candidate import CandidateDetailResponse, CandidateResponse
from app.services.candidate_service import CandidateService

router = APIRouter()
cand_service = CandidateService()


@router.get(
    "/{job_id}/candidates",
    response_model=List[CandidateResponse],
    summary="List all candidate records associated with this job workspace",
)
async def list_candidates(
    job_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    candidates = await cand_service.list_candidates_for_job(
        job_id=job.id,
        session=db,
        skip=skip,
        limit=limit,
    )
    return [CandidateResponse.model_validate(c) for c in candidates]


@router.get(
    "/{job_id}/candidates/{candidate_id}",
    response_model=CandidateDetailResponse,
    summary="Get candidate profile and associated documents",
)
async def get_candidate_details(
    job_id: str,
    candidate_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    candidate = await cand_service.get_candidate_by_id(
        candidate_id=candidate_id,
        job_id=job.id,
        session=db,
    )
    return CandidateDetailResponse.model_validate(candidate)
