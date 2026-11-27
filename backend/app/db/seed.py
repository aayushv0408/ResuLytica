import asyncio
import hashlib
from sqlalchemy import select
from app.db.session import AsyncSessionLocal, engine
from app.db.base import Base
from app.db.models.user import User
from app.db.models.job import Job, JobRequirementVersion
from app.core.security import get_password_hash
from app.core.logging import logger
import app.db.models


async def seed_demo_data():
    """Seed initial recruiter user and demo workspace for presentations and testing."""
    logger.info("Verifying tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # Check if demo user exists
        res = await session.execute(
            select(User).where(User.email == "recruiter@talentlens.ai")
        )
        user = res.scalar_one_or_none()

        if not user:
            logger.info("Creating demo recruiter account: recruiter@talentlens.ai")
            user = User(
                email="recruiter@talentlens.ai",
                password_hash=get_password_hash("demo-talentlens-2026"),
                role="RECRUITER",
                is_active=True,
            )
            session.add(user)
            await session.commit()
            await session.refresh(user)

        # Check if sample job exists
        res_job = await session.execute(
            select(Job).where(Job.owner_user_id == user.id)
        )
        job = res_job.scalar_one_or_none()

        if not job:
            logger.info("Creating demo AI Systems Engineer workspace...")
            jd_text = """Role: Staff AI Platform & Systems Engineer
Department: AI Platforms & Research
Location: Remote / Hybrid

We are seeking a Staff AI Systems Engineer to architect, build, and deploy production-grade Large Language Model systems and scalable retrieval-augmented generation (RAG) pipelines.

Core Requirements:
1. 4+ years of professional backend engineering experience with Python in distributed production environments.
2. Hands-on experience architecting retrieval systems using Vector Databases (e.g., pgvector, Milvus, Pinecone, or Qdrant) and hybrid semantic/lexical search.
3. Proven experience containerizing and orchestrating services with Docker and Kubernetes.
4. Strong foundational understanding of LLM evaluation, prompt engineering, structured output schemas, and guardrails.
5. Bachelor's or Master's degree in Computer Science, Software Engineering, or equivalent practical industry tenure.
"""
            job = Job(
                job_code="JOB-2026-0001",
                owner_user_id=user.id,
                title="Staff AI Platform & Systems Engineer",
                department="AI Research & Engineering",
                jd_raw_text=jd_text,
                status="REQUIREMENTS_APPROVED",
            )
            session.add(job)
            await session.commit()
            await session.refresh(job)

            # Create initial requirements version
            requirements_list = [
                {
                    "id": "req-001",
                    "skill_name": "Python Backend Architecture",
                    "category": "SKILL",
                    "weight": 30.0,
                    "mandatory": True,
                    "description": "Verifiable production backend development in Python.",
                },
                {
                    "id": "req-002",
                    "skill_name": "Vector Databases & Hybrid Search",
                    "category": "SKILL",
                    "weight": 30.0,
                    "mandatory": True,
                    "description": "Experience with pgvector, vector stores, embeddings, or RAG.",
                },
                {
                    "id": "req-003",
                    "skill_name": "Docker & Container Orchestration",
                    "category": "EXPERIENCE",
                    "weight": 25.0,
                    "mandatory": False,
                    "description": "Mentions container orchestration, Docker, or Kubernetes.",
                },
                {
                    "id": "req-004",
                    "skill_name": "Computer Science Degree or Equivalent",
                    "category": "EDUCATION",
                    "weight": 15.0,
                    "mandatory": False,
                    "description": "STEM degree or demonstrably senior engineering tenure.",
                },
            ]
            weights = {r["id"]: r["weight"] for r in requirements_list}
            jd_hash = hashlib.sha256(jd_text.encode("utf-8")).hexdigest()

            req_version = JobRequirementVersion(
                job_id=job.id,
                version_number=1,
                source_jd_hash=jd_hash,
                requirements_json=requirements_list,
                weights_json=weights,
                approved_by=user.id,
            )
            session.add(req_version)
            await session.commit()
            logger.info("Demo workspace and requirements seeded successfully.")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed_demo_data())
