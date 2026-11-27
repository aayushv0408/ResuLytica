import logging
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.errors import NotFoundException
from app.db.models.candidate import Candidate
from app.db.models.document import Document

logger = logging.getLogger("talentlens.candidates")


class CandidateService:
    """Handles candidate querying and profile retrieval."""

    async def list_candidates_for_job(
        self,
        job_id: str,
        session: AsyncSession,
        skip: int = 0,
        limit: int = 100,
    ) -> List[Candidate]:
        stmt = (
            select(Candidate)
            .where(Candidate.job_id == job_id)
            .order_by(Candidate.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await session.execute(stmt)
        return list(result.scalars().all())

    async def get_candidate_by_id(
        self,
        candidate_id: str,
        job_id: str,
        session: AsyncSession,
    ) -> Candidate:
        stmt = (
            select(Candidate)
            .where(Candidate.id == candidate_id, Candidate.job_id == job_id)
            .options(selectinload(Candidate.documents))
        )
        result = await session.execute(stmt)
        candidate = result.scalars().first()

        if not candidate:
            raise NotFoundException(
                message=f"Candidate with id {candidate_id} not found in this job workspace.",
                error_code="CANDIDATE_NOT_FOUND",
            )
        return candidate
