from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, validate_job_access
from app.db.models.candidate import Candidate
from app.db.models.decision import RecruiterDecision
from app.db.models.job import Job
from app.db.models.screening import CandidateRunResult, ScreeningRun
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.screening import (
    CandidateDossierResponse,
    CandidateRunResultResponse,
    ScreeningRunCreate,
    ScreeningRunResponse,
)
from app.services.screening_service import ScreeningService

router = APIRouter()
screening_service = ScreeningService()


@router.post(
    "/{job_id}/runs",
    response_model=ScreeningRunResponse,
    summary="Execute an AI screening run for all candidates uploaded to this job workspace",
)
async def create_screening_run(
    job_id: str,
    run_data: ScreeningRunCreate,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    run = await screening_service.create_and_execute_run(
        job_id=job.id,
        user_id=current_user.id,
        run_data=run_data,
        session=db,
    )
    return await _build_run_response(run.id, job.id, db)


@router.get(
    "/{job_id}/runs",
    response_model=List[ScreeningRunResponse],
    summary="List all past screening runs for this job workspace",
)
async def list_screening_runs(
    job_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    runs = await screening_service.list_runs_for_job(job.id, db)
    responses = []
    for r in runs:
        res = await _build_run_response(r.id, job.id, db)
        responses.append(res)
    return responses


@router.get(
    "/{job_id}/runs/{run_id}",
    response_model=ScreeningRunResponse,
    summary="Get complete details and candidate results for a screening run",
)
async def get_screening_run_details(
    job_id: str,
    run_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _build_run_response(run_id, job.id, db)


@router.get(
    "/{job_id}/runs/{run_id}/candidates/{candidate_id}",
    response_model=CandidateDossierResponse,
    summary="Get candidate screening dossier with evidence citations and potential fit",
)
async def get_candidate_screening_dossier(
    job_id: str,
    run_id: str,
    candidate_id: str,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    dossier = await screening_service.get_candidate_dossier(
        job_id=job.id,
        run_id=run_id,
        candidate_id=candidate_id,
        session=db,
    )
    return CandidateDossierResponse(**dossier)


async def _build_run_response(
    run_id: str, job_id: str, db: AsyncSession
) -> ScreeningRunResponse:
    stmt = (
        select(ScreeningRun)
        .where(ScreeningRun.id == run_id, ScreeningRun.job_id == job_id)
        .options(
            selectinload(ScreeningRun.candidate_results).selectinload(
                CandidateRunResult.candidate
            )
        )
    )
    res = await db.execute(stmt)
    run = res.scalars().first()

    # Fetch recruiter decisions for this run
    dec_stmt = select(RecruiterDecision).where(
        RecruiterDecision.screening_run_id == run_id
    )
    dec_res = await db.execute(dec_stmt)
    decisions = {d.candidate_id: d for d in dec_res.scalars().all()}

    results_data = []
    shortlisted_count = 0
    flagged_count = 0

    sorted_results = sorted(
        run.candidate_results or [],
        key=lambda x: (x.rank if x.rank is not None else 999999, -(x.overall_score or 0.0)),
    )
    for cr in sorted_results:
        cand = cr.candidate
        dec = decisions.get(cr.candidate_id)
        dec_val = dec.decision if dec else "NOT_REVIEWED"
        notes_val = dec.notes if dec else None

        if dec_val == "SHORTLISTED":
            shortlisted_count += 1
        if cr.review_required or cr.reliability_level == "LOW":
            flagged_count += 1

        results_data.append(
            CandidateRunResultResponse(
                id=cr.id,
                screening_run_id=cr.screening_run_id,
                candidate_id=cr.candidate_id,
                candidate_name=cand.display_name if cand else None,
                candidate_email=cand.email if cand else None,
                rank=cr.rank,
                overall_score=cr.overall_score,
                direct_fit_score=cr.direct_fit_score,
                potential_fit_score=cr.potential_fit_score,
                evidence_coverage=cr.evidence_coverage,
                reliability_level=cr.reliability_level,
                screening_status=cr.screening_status,
                review_required=cr.review_required,
                recruiter_decision=dec_val,
                recruiter_notes=notes_val,
            )
        )

    # Sort results by rank asc
    results_data.sort(key=lambda x: (x.rank if x.rank is not None else 9999))

    return ScreeningRunResponse(
        id=run.id,
        job_id=run.job_id,
        requirement_version_id=run.requirement_version_id,
        run_number=run.run_number,
        status=run.status,
        scoring_config=run.scoring_config_json,
        model_provider=run.model_provider,
        model_name=run.model_name,
        started_at=run.started_at,
        completed_at=run.completed_at,
        total_candidates=len(results_data),
        shortlisted_count=shortlisted_count,
        flagged_count=flagged_count,
        results=results_data,
    )
