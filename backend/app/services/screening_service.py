import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.adapters.embedding_provider import get_embedding_provider
from app.adapters.llm_provider import get_llm_provider
from app.core.config import settings
from app.core.errors import BadRequestException, NotFoundException
from app.db.models.candidate import Candidate
from app.db.models.decision import RecruiterDecision
from app.db.models.document import Document, DocumentChunk
from app.db.models.job import Job, JobRequirementVersion
from app.db.models.screening import (
    CandidateRunResult,
    EvidenceItem,
    RequirementAssessment,
    ScreeningRun,
)
from app.schemas.screening import ScreeningRunCreate
from app.services.audit_service import AuditService
from app.services.evidence_retriever import EvidenceRetriever
from app.services.evidence_validator import EvidenceValidator
from app.services.scoring_engine import ScoringEngine
from app.services.uncertainty_engine import UncertaintyEngine

logger = logging.getLogger("talentlens.screening")


def _extract_requirements_list(req_json: Any) -> List[Dict[str, Any]]:
    if isinstance(req_json, dict):
        if "items" in req_json and isinstance(req_json["items"], list):
            return req_json["items"]
        if "requirements" in req_json and isinstance(req_json["requirements"], list):
            return req_json["requirements"]
        return [v for v in req_json.values() if isinstance(v, dict)]
    elif isinstance(req_json, list):
        return req_json
    return []


class ScreeningService:
    """Orchestrates RAG screening, hybrid retrieval, LLM assessment, evidence validation, and scoring."""

    def __init__(self):
        self.evidence_validator = EvidenceValidator(fuzzy_threshold=0.85)
        self.evidence_retriever = EvidenceRetriever()
        self.scoring_engine = ScoringEngine()
        self.uncertainty_engine = UncertaintyEngine()
        self.audit_service = AuditService()

    async def create_and_execute_run(
        self,
        job_id: str,
        user_id: str,
        run_data: ScreeningRunCreate,
        session: AsyncSession,
    ) -> ScreeningRun:
        # 1. Fetch Job and active Requirement Version
        job_stmt = select(Job).where(Job.id == job_id)
        job_res = await session.execute(job_stmt)
        job = job_res.scalars().first()
        if not job:
            raise NotFoundException("Job not found", "JOB_NOT_FOUND")

        ver_stmt = (
            select(JobRequirementVersion)
            .where(JobRequirementVersion.job_id == job_id)
            .order_by(desc(JobRequirementVersion.version_number))
        )
        ver_res = await session.execute(ver_stmt)
        active_version = ver_res.scalars().first()

        if not active_version or not active_version.requirements_json:
            raise BadRequestException(
                "Job has no active requirement version configured. Please review requirements first.",
                "NO_ACTIVE_REQUIREMENTS",
            )

        requirements = _extract_requirements_list(active_version.requirements_json)

        # 2. Initialize LLM Provider & Provenance Metadata
        provider = get_llm_provider(
            provider_name=run_data.model_provider or "gemini",
            api_key=settings.GEMINI_API_KEY,
            model_name=run_data.model_name or "gemini-2.5-flash",
        )
        provenance = provider.get_provenance_metadata()

        # 3. Get Run number
        count_stmt = select(func.count(ScreeningRun.id)).where(
            ScreeningRun.job_id == job_id
        )
        count_res = await session.execute(count_stmt)
        run_number = (count_res.scalar() or 0) + 1

        # 4. Create ScreeningRun record with full reproducibility metadata
        screening_run = ScreeningRun(
            job_id=job_id,
            requirement_version_id=active_version.id,
            run_number=run_number,
            status="PROCESSING",
            scoring_config_json={
                "alpha": run_data.alpha,
                "beta": run_data.beta,
                "scoring_version": ScoringEngine.SCORING_VERSION,
                "note": "Initial experimental values only; validate against labeled recruitment data.",
                "model_provider": provenance["model_provider"],
                "model_name": provenance["model_name"],
                "prompt_version": provenance["prompt_version"],
                "pipeline_version": provenance["pipeline_version"],
                "embedding_model": "all-MiniLM-L6-v2-compatible-384d",
                "retrieval_strategy": "hybrid_vector_lexical_rrf",
                "retrieval_top_k": 4,
            },
            model_provider=provenance["model_provider"],
            model_name=provenance["model_name"],
            started_at=datetime.now(timezone.utc),
            created_by=user_id,
        )
        session.add(screening_run)
        await session.flush()

        # 5. Fetch candidates and their documents
        cand_stmt = (
            select(Candidate)
            .where(Candidate.job_id == job_id)
            .options(
                selectinload(Candidate.documents).selectinload(Document.chunks)
            )
        )
        cand_res = await session.execute(cand_stmt)
        candidates = list(cand_res.scalars().all())

        if not candidates:
            screening_run.status = "COMPLETED"
            screening_run.completed_at = datetime.now(timezone.utc)
            await session.commit()
            return screening_run

        candidate_results: List[CandidateRunResult] = []

        # 6. Screen each candidate via RAG
        for cand in candidates:
            doc = next(
                (d for d in cand.documents if d.document_type == "RESUME"),
                cand.documents[0] if cand.documents else None,
            )

            canonical_text = doc.parsed_text if doc else ""
            chunks = (
                [
                    {
                        "id": ch.id,
                        "chunk_index": ch.chunk_index,
                        "page_number": ch.page_number,
                        "char_start": ch.char_start,
                        "char_end": ch.char_end,
                        "chunk_text": ch.chunk_text,
                    }
                    for ch in doc.chunks
                ]
                if doc and doc.chunks
                else []
            )

            # RAG Step: Retrieve top-k relevant passages per requirement
            retrieved_passages_by_req: Dict[str, List[Any]] = {}
            for req in requirements:
                req_id = str(req.get("id") or req.get("requirement_id"))
                req_text = f"{req.get('skill_name', '')} {req.get('text', '')} {req.get('description', '')} {req.get('acceptance_criteria', '')}".strip()
                passages = await self.evidence_retriever.retrieve_candidate_evidence(
                    job_id=job_id,
                    candidate_id=cand.id,
                    requirement_text=req_text,
                    session=session,
                    top_k=4,
                )
                retrieved_passages_by_req[req_id] = passages

            # LLM evaluation on grounded passages
            assessment_payload = provider.assess_candidate(
                requirements=requirements,
                resume_text=canonical_text or "",
                retrieved_passages_by_req=retrieved_passages_by_req,
            )

            llm_assessments = assessment_payload.get("assessments", [])
            potential_data = assessment_payload.get("potential_analysis", {})

            # Evidence Grounding and Source Provenance Validation
            processed_assessments = []
            candidate_has_ungrounded_evidence = False

            for la in llm_assessments:
                report = self.evidence_validator.validate_assessment_evidence(
                    assessment=la,
                    canonical_text=canonical_text,
                    chunks=chunks,
                    document_id=doc.id if doc else None,
                )

                if report.requires_human_review or not report.is_fully_grounded:
                    candidate_has_ungrounded_evidence = True

                processed_assessments.append(
                    {
                        "requirement_id": report.requirement_id,
                        "match_status": report.match_status,
                        "match_score": report.match_score,
                        "explanation": report.explanation,
                        "validation_status": report.validation_status,
                        "evidence": report.validated_evidence,
                        "anomalies": report.anomalies,
                    }
                )

            # Scoring calculation
            scores = self.scoring_engine.calculate_scores(
                assessments=processed_assessments,
                requirements=requirements,
                potential_data=potential_data,
                alpha=run_data.alpha,
                beta=run_data.beta,
            )

            # Uncertainty & Reliability analysis
            uncertainty = self.uncertainty_engine.analyze(
                assessments=processed_assessments,
                requirements=requirements,
                scores={
                    "overall_score": scores.overall_score,
                    "direct_fit_score": scores.direct_fit_score,
                    "evidence_coverage": scores.evidence_coverage,
                },
                parse_status=doc.parse_status if doc else "PARSE_ERROR",
            )

            # Force human review if any claim was ungrounded or invalid source
            review_required = uncertainty.review_required or candidate_has_ungrounded_evidence
            screening_status = "NEEDS_REVIEW" if review_required else "COMPLETED"

            # Persist CandidateRunResult
            run_result = CandidateRunResult(
                screening_run_id=screening_run.id,
                candidate_id=cand.id,
                direct_fit_score=scores.direct_fit_score,
                potential_fit_score=scores.potential_fit_score,
                overall_score=scores.overall_score,
                evidence_coverage=scores.evidence_coverage,
                reliability_level=uncertainty.reliability_level,
                screening_status=screening_status,
                review_required=review_required,
            )
            session.add(run_result)
            await session.flush()

            # Persist RequirementAssessment and EvidenceItem
            for pa in processed_assessments:
                req_assess = RequirementAssessment(
                    candidate_run_result_id=run_result.id,
                    requirement_id=str(pa.get("requirement_id")),
                    match_score=pa.get("match_score"),
                    match_status=pa.get("match_status", "INSUFFICIENT_INFORMATION"),
                    explanation=pa.get("explanation", ""),
                    validation_status=pa.get("validation_status", "VALIDATED"),
                    uncertainty_json={
                        "potential_analysis": scores.potential_analysis,
                        "diagnostics": uncertainty.diagnostics,
                        "flags": uncertainty.flags,
                        "anomalies": pa.get("anomalies", []),
                        "provenance": provenance,
                        "scoring_version": scores.scoring_version,
                        "assessable_direct_fit": scores.assessable_direct_fit_score,
                    },
                )
                session.add(req_assess)
                await session.flush()

                for ev in pa.get("evidence", []):
                    ev_item = EvidenceItem(
                        requirement_assessment_id=req_assess.id,
                        document_id=ev.get("document_id") or (doc.id if doc else ""),
                        chunk_id=ev.get("chunk_id"),
                        page_number=ev.get("page_number", 1),
                        section_name=None,
                        char_start=ev.get("char_start"),
                        char_end=ev.get("char_end"),
                        quote_text=ev.get("quote_text", ""),
                        validation_status=ev.get("validation_status", "VALIDATED"),
                    )
                    session.add(ev_item)

            candidate_results.append(run_result)

        # 7. Deterministic Ranking
        ranked_payloads = [
            {
                "obj": cr,
                "overall_score": cr.overall_score,
                "direct_fit_score": cr.direct_fit_score,
                "evidence_coverage": cr.evidence_coverage,
                "candidate_id": cr.candidate_id,
            }
            for cr in candidate_results
        ]
        sorted_ranks = self.scoring_engine.rank_candidates(ranked_payloads)
        for rank_info in sorted_ranks:
            rank_info["obj"].rank = rank_info["rank"]

        # 8. Mark Run COMPLETED
        screening_run.status = "COMPLETED"
        screening_run.completed_at = datetime.now(timezone.utc)

        # 9. Audit Event
        await self.audit_service.log_event(
            job_id=job_id,
            user_id=user_id,
            action="SCREENING_RUN_EXECUTED",
            entity_type="SCREENING_RUN",
            entity_id=screening_run.id,
            details={
                "run_number": run_number,
                "total_candidates": len(candidate_results),
                "alpha": run_data.alpha,
                "beta": run_data.beta,
                "model_name": run_data.model_name,
                "retrieval_strategy": "hybrid_vector_lexical_rrf",
            },
            session=session,
        )

        await session.commit()
        await session.refresh(screening_run)
        return screening_run

    async def list_runs_for_job(
        self, job_id: str, session: AsyncSession
    ) -> List[ScreeningRun]:
        stmt = (
            select(ScreeningRun)
            .where(ScreeningRun.job_id == job_id)
            .order_by(desc(ScreeningRun.run_number))
            .options(selectinload(ScreeningRun.candidate_results))
        )
        res = await session.execute(stmt)
        return list(res.scalars().all())

    async def get_run_by_id(
        self, run_id: str, job_id: str, session: AsyncSession
    ) -> ScreeningRun:
        stmt = (
            select(ScreeningRun)
            .where(ScreeningRun.id == run_id, ScreeningRun.job_id == job_id)
            .options(
                selectinload(ScreeningRun.candidate_results).selectinload(
                    CandidateRunResult.candidate
                )
            )
        )
        res = await session.execute(stmt)
        run = res.scalars().first()
        if not run:
            raise NotFoundException("Screening run not found", "RUN_NOT_FOUND")
        return run

    async def get_candidate_dossier(
        self,
        job_id: str,
        run_id: str,
        candidate_id: str,
        session: AsyncSession,
    ) -> Dict[str, Any]:
        stmt = (
            select(CandidateRunResult)
            .where(
                CandidateRunResult.screening_run_id == run_id,
                CandidateRunResult.candidate_id == candidate_id,
            )
            .options(
                selectinload(CandidateRunResult.candidate).selectinload(
                    Candidate.documents
                ),
                selectinload(CandidateRunResult.assessments).selectinload(
                    RequirementAssessment.evidence_items
                ),
            )
        )
        res = await session.execute(stmt)
        crr = res.scalars().first()
        if not crr:
            raise NotFoundException(
                "Candidate screening result not found for this run",
                "RESULT_NOT_FOUND",
            )

        dec_stmt = select(RecruiterDecision).where(
            RecruiterDecision.screening_run_id == run_id,
            RecruiterDecision.candidate_id == candidate_id,
        )
        dec_res = await session.execute(dec_stmt)
        decision = dec_res.scalars().first()

        run_stmt = select(ScreeningRun).where(ScreeningRun.id == run_id)
        r_res = await session.execute(run_stmt)
        run = r_res.scalars().first()

        ver_stmt = select(JobRequirementVersion).where(
            JobRequirementVersion.id == run.requirement_version_id
        )
        v_res = await session.execute(ver_stmt)
        req_ver = v_res.scalars().first()
        reqs = _extract_requirements_list(req_ver.requirements_json if req_ver else None)
        req_map = {str(r.get("id") or r.get("requirement_id")): r for r in reqs}

        assessments_data = []
        diagnostics = None
        potential_analysis = None

        for a in crr.assessments:
            r_meta = req_map.get(str(a.requirement_id), {})
            if a.uncertainty_json:
                if not diagnostics:
                    diagnostics = a.uncertainty_json.get("diagnostics")
                if not potential_analysis:
                    potential_analysis = a.uncertainty_json.get("potential_analysis")

            ev_items = [
                {
                    "id": ev.id,
                    "document_id": ev.document_id,
                    "chunk_id": ev.chunk_id,
                    "page_number": ev.page_number,
                    "section_name": ev.section_name,
                    "char_start": ev.char_start,
                    "char_end": ev.char_end,
                    "quote_text": ev.quote_text,
                    "validation_status": ev.validation_status,
                }
                for ev in a.evidence_items
            ]

            assessments_data.append(
                {
                    "id": a.id,
                    "requirement_id": a.requirement_id,
                    "requirement_text": r_meta.get("skill_name", a.requirement_id),
                    "requirement_weight": r_meta.get("weight"),
                    "mandatory": r_meta.get("mandatory", False),
                    "match_score": a.match_score,
                    "match_status": a.match_status,
                    "explanation": a.explanation,
                    "validation_status": a.validation_status,
                    "uncertainty_json": a.uncertainty_json,
                    "evidence": ev_items,
                }
            )

        resume_doc = next(
            (d for d in crr.candidate.documents if d.document_type == "RESUME"),
            crr.candidate.documents[0] if crr.candidate.documents else None,
        )

        return {
            "id": crr.id,
            "screening_run_id": crr.screening_run_id,
            "candidate_id": crr.candidate_id,
            "candidate_name": crr.candidate.display_name,
            "candidate_email": crr.candidate.email,
            "rank": crr.rank,
            "overall_score": crr.overall_score,
            "direct_fit_score": crr.direct_fit_score,
            "potential_fit_score": crr.potential_fit_score,
            "evidence_coverage": crr.evidence_coverage,
            "reliability_level": crr.reliability_level,
            "screening_status": crr.screening_status,
            "review_required": crr.review_required,
            "recruiter_decision": decision.decision if decision else "NOT_REVIEWED",
            "recruiter_notes": decision.notes if decision else None,
            "assessments": assessments_data,
            "potential_analysis": potential_analysis,
            "diagnostics": diagnostics,
            "parsed_resume_text": resume_doc.parsed_text if resume_doc else None,
        }
