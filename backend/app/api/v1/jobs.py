from typing import List, Optional
from fastapi import APIRouter, Depends, status, Body, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.db.models.user import User
from app.db.models.job import Job, JobRequirementVersion
from app.schemas.job import (
    JobCreate,
    JobUpdate,
    JobResponse,
    RequirementsUpdateRequest,
    JobRequirementVersionResponse,
    RequirementItem,
)
from app.api.deps import get_current_user
from app.adapters.llm_provider import get_llm_provider
from app.core.config import settings
from app.services.job_service import (
    create_job_workspace,
    list_user_jobs,
    get_job_or_404,
    update_job_workspace,
    save_and_approve_requirements,
    delete_job_workspace,
)

router = APIRouter(prefix="/jobs", tags=["Jobs & Workspaces"])


@router.get("", response_model=List[JobResponse])
async def list_jobs(
    include_archived: bool = False,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List all job workspaces belonging to the authenticated user."""
    return await list_user_jobs(db=db, user_id=current_user.id, include_archived=include_archived)


@router.post("", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
async def create_job(
    job_in: JobCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new job screening workspace."""
    job = await create_job_workspace(db=db, owner_user_id=current_user.id, job_in=job_in)
    return JobResponse(
        id=job.id,
        job_code=job.job_code,
        title=job.title,
        department=job.department,
        status=job.status,
        candidate_count=0,
        shortlisted_count=0,
        flagged_count=0,
        latest_run_status=None,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.get("/{job_id}", response_model=JobResponse)
async def get_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get single job workspace details and metrics."""
    job = await get_job_or_404(db=db, job_id=job_id, user_id=current_user.id)
    # Get user's jobs to fetch calculated stats
    jobs = await list_user_jobs(db=db, user_id=current_user.id, include_archived=True)
    for j in jobs:
        if j.id == job.id:
            return j
    return JobResponse(
        id=job.id,
        job_code=job.job_code,
        title=job.title,
        department=job.department,
        status=job.status,
        candidate_count=0,
        shortlisted_count=0,
        flagged_count=0,
        latest_run_status=None,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.patch("/{job_id}", response_model=JobResponse)
async def update_job(
    job_id: str,
    job_update: JobUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update job workspace metadata or status."""
    job = await update_job_workspace(db=db, job_id=job_id, user_id=current_user.id, job_update=job_update)
    jobs = await list_user_jobs(db=db, user_id=current_user.id, include_archived=True)
    for j in jobs:
        if j.id == job.id:
            return j
    return JobResponse(
        id=job.id,
        job_code=job.job_code,
        title=job.title,
        department=job.department,
        status=job.status,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.delete(
    "/{job_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Permanently delete a job workspace",
)
async def delete_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Permanently delete a job workspace, including its criteria, resumes, and screening runs."""
    await delete_job_workspace(db=db, job_id=job_id, user_id=current_user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)



@router.post("/{job_id}/jd", response_model=JobResponse)
async def update_job_description(
    job_id: str,
    jd_raw_text: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update the raw Job Description text for a workspace."""
    job = await update_job_workspace(
        db=db,
        job_id=job_id,
        user_id=current_user.id,
        job_update=JobUpdate(jd_raw_text=jd_raw_text),
    )
    return await get_job(job_id=job.id, current_user=current_user, db=db)


@router.get("/{job_id}/requirements", response_model=Optional[JobRequirementVersionResponse])
async def get_latest_requirements(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve the latest approved requirements snapshot for a job."""
    await get_job_or_404(db=db, job_id=job_id, user_id=current_user.id)
    
    stmt = (
        select(JobRequirementVersion)
        .where(JobRequirementVersion.job_id == job_id)
        .order_by(JobRequirementVersion.version_number.desc())
        .limit(1)
    )
    result = await db.execute(stmt)
    req_version = result.scalar_one_or_none()
    
    if not req_version:
        return None

    items = [
        RequirementItem(**item) for item in req_version.requirements_json.get("items", [])
    ]
    return JobRequirementVersionResponse(
        id=req_version.id,
        job_id=req_version.job_id,
        version_number=req_version.version_number,
        source_jd_hash=req_version.source_jd_hash,
        requirements=items,
        weights=req_version.weights_json,
        approved_at=req_version.approved_at,
        is_active=True,
    )


@router.post(
    "/{job_id}/extract-requirements",
    response_model=List[RequirementItem],
    summary="Extract structured hiring criteria from Job Description text using AI",
)
async def extract_requirements(
    job_id: str,
    jd_raw_text: Optional[str] = Body(None, embed=True),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Analyze JD text and extract structured, weighted requirement criteria."""
    job = await get_job_or_404(db=db, job_id=job_id, user_id=current_user.id)
    text_to_parse = jd_raw_text or job.jd_raw_text or ""

    llm = get_llm_provider(
        provider_name=settings.DEFAULT_LLM_PROVIDER,
        api_key=settings.GEMINI_API_KEY,
        model_name=settings.DEFAULT_LLM_MODEL,
    )
    raw_reqs = llm.extract_requirements_from_jd(text_to_parse)

    items = []
    for i, r in enumerate(raw_reqs):
        items.append(
            RequirementItem(
                id=f"req-{i+1:03d}",
                text=r.get("skill_name") or r.get("text") or f"Requirement {i+1}",
                category=r.get("category", "REQUIRED"),
                weight=r.get("weight", 20.0),
                mandatory=r.get("mandatory", True if i < 2 else False),
                acceptance_criteria=r.get("description") or f"Candidate must provide documented evidence of {r.get('skill_name')}.",
            )
        )
    return items


async def _save_requirements(
    job_id: str,
    req_in: RequirementsUpdateRequest,
    current_user: User,
    db: AsyncSession,
) -> JobRequirementVersionResponse:
    req_version = await save_and_approve_requirements(
        db=db,
        job_id=job_id,
        user_id=current_user.id,
        req_in=req_in,
    )
    items = [
        RequirementItem(**item) for item in req_version.requirements_json.get("items", [])
    ]
    return JobRequirementVersionResponse(
        id=req_version.id,
        job_id=req_version.job_id,
        version_number=req_version.version_number,
        source_jd_hash=req_version.source_jd_hash,
        requirements=items,
        weights=req_version.weights_json,
        approved_at=req_version.approved_at,
        is_active=True,
    )


@router.post(
    "/{job_id}/requirements",
    response_model=JobRequirementVersionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save or create new job requirements version",
)
@router.put(
    "/{job_id}/requirements",
    response_model=JobRequirementVersionResponse,
    status_code=status.HTTP_200_OK,
    summary="Update or create new job requirements version",
)
async def create_requirements(
    job_id: str,
    req_in: RequirementsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Save or create a requirements snapshot for screening."""
    return await _save_requirements(job_id=job_id, req_in=req_in, current_user=current_user, db=db)


@router.post(
    "/{job_id}/requirements/approve",
    response_model=JobRequirementVersionResponse,
    status_code=status.HTTP_200_OK,
    summary="Approve and lock requirements snapshot for screening",
)
async def approve_requirements(
    job_id: str,
    req_in: RequirementsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Approve and lock an immutable requirements snapshot for screening."""
    return await _save_requirements(job_id=job_id, req_in=req_in, current_user=current_user, db=db)
