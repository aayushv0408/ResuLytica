import logging
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import BadRequestException, NotFoundException
from app.db.models.candidate import Candidate
from app.db.models.decision import RecruiterDecision
from app.db.models.screening import ScreeningRun
from app.schemas.decision import RecruiterDecisionCreate
from app.services.audit_service import AuditService

logger = logging.getLogger("talentlens.decisions")


class DecisionService:
    """Manages human recruiter decisions, overrides, and audit trails."""

    VALID_DECISIONS = {
        "NOT_REVIEWED",
        "SHORTLISTED",
        "NOT_SHORTLISTED",
        "FLAGGED_FOR_REVIEW",
    }

    def __init__(self):
        self.audit_service = AuditService()

    async def record_decision(
        self,
        job_id: str,
        run_id: str,
        candidate_id: str,
        user_id: str,
        decision_data: RecruiterDecisionCreate,
        session: AsyncSession,
    ) -> RecruiterDecision:
        if decision_data.decision not in self.VALID_DECISIONS:
            raise BadRequestException(
                f"Invalid decision '{decision_data.decision}'. Must be one of: {', '.join(self.VALID_DECISIONS)}",
                "INVALID_DECISION",
            )

        # Validate candidate and run
        cand_stmt = select(Candidate).where(
            Candidate.id == candidate_id, Candidate.job_id == job_id
        )
        cand_res = await session.execute(cand_stmt)
        if not cand_res.scalars().first():
            raise NotFoundException("Candidate not found in this job", "CANDIDATE_NOT_FOUND")

        run_stmt = select(ScreeningRun).where(
            ScreeningRun.id == run_id, ScreeningRun.job_id == job_id
        )
        run_res = await session.execute(run_stmt)
        if not run_res.scalars().first():
            raise NotFoundException("Screening run not found in this job", "RUN_NOT_FOUND")

        # Check existing decision
        stmt = select(RecruiterDecision).where(
            RecruiterDecision.screening_run_id == run_id,
            RecruiterDecision.candidate_id == candidate_id,
        )
        res = await session.execute(stmt)
        existing = res.scalars().first()

        prior_decision = existing.decision if existing else "NOT_REVIEWED"

        if existing:
            existing.decision = decision_data.decision
            existing.notes = decision_data.notes
            existing.override_reason = decision_data.override_reason
            existing.reviewer_user_id = user_id
            existing.updated_at = datetime.now(timezone.utc)
            decision_obj = existing
        else:
            decision_obj = RecruiterDecision(
                job_id=job_id,
                screening_run_id=run_id,
                candidate_id=candidate_id,
                decision=decision_data.decision,
                notes=decision_data.notes,
                reviewer_user_id=user_id,
                override_reason=decision_data.override_reason,
            )
            session.add(decision_obj)

        await session.flush()

        # Audit logging
        await self.audit_service.log_event(
            job_id=job_id,
            user_id=user_id,
            action="RECRUITER_DECISION_UPDATED",
            entity_type="RECRUITER_DECISION",
            entity_id=decision_obj.id,
            details={
                "candidate_id": candidate_id,
                "screening_run_id": run_id,
                "prior_decision": prior_decision,
                "new_decision": decision_data.decision,
                "override_reason": decision_data.override_reason,
            },
            session=session,
        )

        await session.commit()
        await session.refresh(decision_obj)
        return decision_obj
