from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, validate_job_access
from app.db.models.job import Job
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.decision import RecruiterDecisionCreate, RecruiterDecisionResponse
from app.services.decision_service import DecisionService

router = APIRouter()
decision_service = DecisionService()


@router.post(
    "/{job_id}/runs/{run_id}/candidates/{candidate_id}/decision",
    response_model=RecruiterDecisionResponse,
    summary="Record or update a human recruiter decision, notes, or override reason",
)
async def submit_recruiter_decision(
    job_id: str,
    run_id: str,
    candidate_id: str,
    decision_data: RecruiterDecisionCreate,
    job: Job = Depends(validate_job_access),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    decision = await decision_service.record_decision(
        job_id=job.id,
        run_id=run_id,
        candidate_id=candidate_id,
        user_id=current_user.id,
        decision_data=decision_data,
        session=db,
    )
    return RecruiterDecisionResponse.model_validate(decision)
