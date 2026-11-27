import hashlib
import os
import shutil
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import select, func, and_, delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.db.models.job import Job, JobRequirementVersion
from app.db.models.candidate import Candidate
from app.db.models.document import Document, DocumentChunk
from app.db.models.screening import (
    ScreeningRun,
    CandidateRunResult,
    RequirementAssessment,
    EvidenceItem,
)
from app.db.models.decision import RecruiterDecision
from app.db.models.audit import AuditEvent
from app.schemas.job import JobCreate, JobUpdate, JobResponse, RequirementsUpdateRequest
from app.core.errors import EntityNotFoundException, UnauthorizedWorkspaceAccessException
from app.services.audit_service import record_audit_event


async def generate_job_code(db: AsyncSession) -> str:
    """Generate a unique, human-readable job code in the format JOB-YYYY-XXXX."""
    year = datetime.now().year
    stmt = select(func.count(Job.id)).where(Job.job_code.like(f"JOB-{year}-%"))
    result = await db.execute(stmt)
    count = result.scalar_one() or 0
    return f"JOB-{year}-{count + 1:04d}"


async def create_job_workspace(
    db: AsyncSession,
    owner_user_id: str,
    job_in: JobCreate,
) -> Job:
    """Create a new job screening workspace."""
    job_code = await generate_job_code(db)
    job = Job(
        job_code=job_code,
        owner_user_id=owner_user_id,
        title=job_in.title,
        department=job_in.department,
        jd_raw_text=job_in.jd_raw_text,
        status="DRAFT",
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)

    await record_audit_event(
        db=db,
        actor_user_id=owner_user_id,
        event_type="WORKSPACE_CREATED",
        target_type="JOB",
        target_id=job.id,
        job_id=job.id,
        metadata={"job_code": job.job_code, "title": job.title},
    )
    return job


async def get_job_or_404(
    db: AsyncSession,
    job_id: str,
    user_id: str,
) -> Job:
    """Retrieve a job by ID and verify ownership/authorization."""
    stmt = select(Job).where(Job.id == job_id)
    result = await db.execute(stmt)
    job = result.scalar_one_or_none()
    
    if not job:
        raise EntityNotFoundException("Job workspace", job_id)
    if job.owner_user_id != user_id:
        raise UnauthorizedWorkspaceAccessException(job_id)
    return job


async def list_user_jobs(
    db: AsyncSession,
    user_id: str,
    include_archived: bool = False,
) -> List[JobResponse]:
    """List all job workspaces owned by the user with aggregate metrics."""
    conditions = [Job.owner_user_id == user_id]
    if not include_archived:
        conditions.append(Job.status != "ARCHIVED")

    stmt = select(Job).where(and_(*conditions)).order_by(Job.created_at.desc())
    result = await db.execute(stmt)
    jobs = result.scalars().all()

    responses: List[JobResponse] = []
    for job in jobs:
        # Candidate count
        c_stmt = select(func.count(Candidate.id)).where(Candidate.job_id == job.id)
        c_res = await db.execute(c_stmt)
        candidate_count = c_res.scalar_one() or 0

        # Latest run status
        r_stmt = (
            select(ScreeningRun.status)
            .where(ScreeningRun.job_id == job.id)
            .order_by(ScreeningRun.run_number.desc())
            .limit(1)
        )
        r_res = await db.execute(r_stmt)
        latest_run_status = r_res.scalar_one_or_none()

        # Shortlisted & Flagged decisions count
        d_short_stmt = select(func.count(RecruiterDecision.id)).where(
            and_(RecruiterDecision.job_id == job.id, RecruiterDecision.decision == "SHORTLISTED")
        )
        short_res = await db.execute(d_short_stmt)
        shortlisted_count = short_res.scalar_one() or 0

        d_flag_stmt = select(func.count(RecruiterDecision.id)).where(
            and_(RecruiterDecision.job_id == job.id, RecruiterDecision.decision == "FLAGGED_FOR_REVIEW")
        )
        flag_res = await db.execute(d_flag_stmt)
        flagged_count = flag_res.scalar_one() or 0

        responses.append(
            JobResponse(
                id=job.id,
                job_code=job.job_code,
                title=job.title,
                department=job.department,
                status=job.status,
                candidate_count=candidate_count,
                shortlisted_count=shortlisted_count,
                flagged_count=flagged_count,
                latest_run_status=latest_run_status,
                created_at=job.created_at,
                updated_at=job.updated_at,
            )
        )
    return responses


async def update_job_workspace(
    db: AsyncSession,
    job_id: str,
    user_id: str,
    job_update: JobUpdate,
) -> Job:
    """Update workspace title, department, JD text, or status."""
    job = await get_job_or_404(db, job_id, user_id)

    if job_update.title is not None:
        job.title = job_update.title
    if job_update.department is not None:
        job.department = job_update.department
    if job_update.jd_raw_text is not None:
        job.jd_raw_text = job_update.jd_raw_text
    if job_update.status is not None:
        job.status = job_update.status
        if job_update.status == "ARCHIVED":
            job.archived_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(job)

    await record_audit_event(
        db=db,
        actor_user_id=user_id,
        event_type="WORKSPACE_UPDATED",
        target_type="JOB",
        target_id=job.id,
        job_id=job.id,
        metadata={"updated_fields": list(job_update.model_dump(exclude_unset=True).keys())},
    )
    return job


async def save_and_approve_requirements(
    db: AsyncSession,
    job_id: str,
    user_id: str,
    req_in: RequirementsUpdateRequest,
) -> JobRequirementVersion:
    """Save and approve an immutable requirements version for a job workspace."""
    job = await get_job_or_404(db, job_id, user_id)

    # Compute hash of source JD text
    source_text = job.jd_raw_text or ""
    source_jd_hash = hashlib.sha256(source_text.encode("utf-8")).hexdigest()

    # Determine latest version number
    v_stmt = select(func.max(JobRequirementVersion.version_number)).where(
        JobRequirementVersion.job_id == job_id
    )
    v_res = await db.execute(v_stmt)
    latest_v = v_res.scalar_one() or 0
    new_version_num = latest_v + 1

    # Extract requirements JSON & weights JSON
    requirements_data = [r.model_dump() for r in req_in.requirements]
    weights_data = {r.id: r.weight for r in req_in.requirements}

    req_version = JobRequirementVersion(
        job_id=job_id,
        version_number=new_version_num,
        source_jd_hash=source_jd_hash,
        requirements_json={"items": requirements_data},
        weights_json=weights_data,
        approved_by=user_id,
        approved_at=datetime.now(timezone.utc),
    )
    db.add(req_version)
    
    # Update job status
    job.status = "REQUIREMENTS_APPROVED"
    await db.commit()
    await db.refresh(req_version)

    await record_audit_event(
        db=db,
        actor_user_id=user_id,
        event_type="REQUIREMENTS_APPROVED",
        target_type="JOB_REQUIREMENT_VERSION",
        target_id=req_version.id,
        job_id=job.id,
        metadata={
            "version_number": new_version_num,
            "total_requirements": len(requirements_data),
        },
    )
    return req_version


async def delete_job_workspace(
    db: AsyncSession,
    job_id: str,
    user_id: str,
) -> None:
    """Permanently delete a job workspace and all related documents, runs, evaluations, and files."""
    job = await get_job_or_404(db, job_id, user_id)
    saved_job_code = job.job_code
    saved_title = job.title

    # 1. Clean up physical document files on disk
    storage_dir = os.path.join(settings.STORAGE_DIR, "resumes", job_id)
    if os.path.exists(storage_dir):
        shutil.rmtree(storage_dir, ignore_errors=True)

    # 2. Clean up child records to ensure clean deletion across all SQLite / PostgreSQL environments
    await db.execute(delete(AuditEvent).where(AuditEvent.job_id == job_id))
    await db.execute(delete(RecruiterDecision).where(RecruiterDecision.job_id == job_id))

    # Clean up screening runs and their nested evaluation results
    run_stmt = select(ScreeningRun.id).where(ScreeningRun.job_id == job_id)
    run_res = await db.execute(run_stmt)
    run_ids = [r[0] for r in run_res.fetchall()]

    if run_ids:
        crr_stmt = select(CandidateRunResult.id).where(CandidateRunResult.screening_run_id.in_(run_ids))
        crr_res = await db.execute(crr_stmt)
        crr_ids = [c[0] for c in crr_res.fetchall()]

        if crr_ids:
            ra_stmt = select(RequirementAssessment.id).where(RequirementAssessment.candidate_run_result_id.in_(crr_ids))
            ra_res = await db.execute(ra_stmt)
            ra_ids = [a[0] for a in ra_res.fetchall()]

            if ra_ids:
                await db.execute(delete(EvidenceItem).where(EvidenceItem.requirement_assessment_id.in_(ra_ids)))
                await db.execute(delete(RequirementAssessment).where(RequirementAssessment.id.in_(ra_ids)))

            await db.execute(delete(CandidateRunResult).where(CandidateRunResult.id.in_(crr_ids)))

        await db.execute(delete(ScreeningRun).where(ScreeningRun.id.in_(run_ids)))

    # Documents and document chunks
    doc_stmt = select(Document.id).where(Document.job_id == job_id)
    doc_res = await db.execute(doc_stmt)
    doc_ids = [d[0] for d in doc_res.fetchall()]
    if doc_ids:
        await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id.in_(doc_ids)))
        await db.execute(delete(Document).where(Document.id.in_(doc_ids)))

    # Candidates
    await db.execute(delete(Candidate).where(Candidate.job_id == job_id))

    # Requirement versions
    await db.execute(delete(JobRequirementVersion).where(JobRequirementVersion.job_id == job_id))

    # Delete the job workspace entity itself
    await db.delete(job)
    await db.commit()

    # Record workspace deletion in audit log (without job_id constraint)
    await record_audit_event(
        db=db,
        actor_user_id=user_id,
        event_type="WORKSPACE_DELETED",
        target_type="JOB",
        target_id=job_id,
        job_id=None,
        metadata={"job_code": saved_job_code, "title": saved_title},
    )
    await db.commit()

