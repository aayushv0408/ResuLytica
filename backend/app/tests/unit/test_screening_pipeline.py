import io
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_full_screening_lifecycle(client: AsyncClient):
    # 1. Register & Authenticate User
    reg_res = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "lead.recruiter@talentlens.io",
            "password": "Password123!",
        },
    )
    assert reg_res.status_code == 201

    login_res = await client.post(
        "/api/v1/auth/login",
        json={
            "email": "lead.recruiter@talentlens.io",
            "password": "Password123!",
        },
    )
    assert login_res.status_code == 200
    auth_token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {auth_token}"}

    # 2. Create Job Workspace
    job_res = await client.post(
        "/api/v1/jobs",
        headers=headers,
        json={
            "title": "Lead Backend Systems Architect",
            "department": "Platform Engineering",
            "jd_raw_text": (
                "We are seeking a Lead Backend Systems Architect. "
                "Requirements: 5+ years with Python, FastAPI async frameworks, PostgreSQL relational databases, "
                "Docker containerization, and distributed systems."
            ),
        },
    )
    assert job_res.status_code == 201
    job = job_res.json()
    job_id = job["id"]
    assert job["job_code"].startswith("JOB-")

    # 3. Create & Activate Job Requirements Version
    req_res = await client.post(
        f"/api/v1/jobs/{job_id}/requirements",
        headers=headers,
        json={
            "requirements": [
                {
                    "skill_name": "Python Backend Architecture",
                    "category": "SKILL",
                    "mandatory": True,
                    "weight": 35.0,
                    "description": "Expertise in Python async systems",
                },
                {
                    "skill_name": "FastAPI REST API Design",
                    "category": "SKILL",
                    "mandatory": True,
                    "weight": 35.0,
                    "description": "High-throughput API development",
                },
                {
                    "skill_name": "PostgreSQL Database Performance",
                    "category": "SKILL",
                    "mandatory": False,
                    "weight": 30.0,
                    "description": "Indexing, queries, and transactions",
                },
            ]
        },
    )
    assert req_res.status_code == 201
    assert req_res.json()["is_active"] is True

    # 4. Upload Resumes (Candidate A: strong match, Candidate B: partial/missing)
    resume_a_content = (
        "Alice Chen\n"
        "Staff Software Engineer\n"
        "alice.chen@example.com | (555) 234-5678 | github.com/alicechen | linkedin.com/in/alicechen\n\n"
        "EXPERIENCE\n"
        "Principal Architect at CloudScale\n"
        "Led team building core Python backend architecture using FastAPI for 50,000 req/sec.\n"
        "Optimized PostgreSQL database performance reducing query latency by 45%.\n"
    ).encode("utf-8")

    resume_b_content = (
        "Bob Miller\n"
        "Junior Developer\n"
        "bob.miller@example.com | (555) 987-6543\n\n"
        "EXPERIENCE\n"
        "Junior Web Developer at StartCo\n"
        "Maintained legacy WordPress site and basic PHP scripts. Basic familiarity with Python syntax.\n"
    ).encode("utf-8")

    upload_res = await client.post(
        f"/api/v1/jobs/{job_id}/resumes/upload",
        headers=headers,
        files=[
            ("files", ("alice_chen_resume.txt", io.BytesIO(resume_a_content), "text/plain")),
            ("files", ("bob_miller_resume.txt", io.BytesIO(resume_b_content), "text/plain")),
        ],
    )
    assert upload_res.status_code == 200
    upload_data = upload_res.json()
    assert upload_data["total_uploaded"] == 2
    assert upload_data["successful_parses"] == 2

    # 5. List Candidates
    cands_res = await client.get(f"/api/v1/jobs/{job_id}/candidates", headers=headers)
    assert cands_res.status_code == 200
    candidates = cands_res.json()
    assert len(candidates) == 2

    alice_cand = next(c for c in candidates if "Alice" in (c["display_name"] or ""))
    bob_cand = next(c for c in candidates if "Bob" in (c["display_name"] or ""))

    # 6. Trigger AI Screening Run (RAG Pipeline execution)
    run_res = await client.post(
        f"/api/v1/jobs/{job_id}/runs",
        headers=headers,
        json={"alpha": 0.80, "beta": 0.20, "model_provider": "mock", "model_name": "mock-llm-v1"},
    )
    assert run_res.status_code == 200
    run_data = run_res.json()
    run_id = run_data["id"]
    assert run_data["status"] == "COMPLETED"
    assert len(run_data["results"]) == 2

    # Verify Alice is ranked #1 due to strong verified evidence
    assert run_data["results"][0]["candidate_id"] == alice_cand["id"]
    assert run_data["results"][0]["rank"] == 1
    assert run_data["results"][0]["overall_score"] > run_data["results"][1]["overall_score"]

    # 7. Retrieve Alice's Complete Dossier
    dossier_res = await client.get(
        f"/api/v1/jobs/{job_id}/runs/{run_id}/candidates/{alice_cand['id']}",
        headers=headers,
    )
    assert dossier_res.status_code == 200
    dossier = dossier_res.json()
    assert dossier["candidate_name"] == "Alice Chen"
    assert len(dossier["assessments"]) == 3
    # Verify citations exist and are marked VALIDATED
    for a in dossier["assessments"]:
        if a["match_status"] == "SUPPORTED":
            assert len(a["evidence"]) > 0
            assert a["evidence"][0]["validation_status"] == "VALIDATED"

    # 8. Record Human Recruiter Decision for Alice (SHORTLISTED)
    dec_res = await client.post(
        f"/api/v1/jobs/{job_id}/runs/{run_id}/candidates/{alice_cand['id']}/decision",
        headers=headers,
        json={
            "decision": "SHORTLISTED",
            "notes": "Exceptional fit for lead architect role. Verbatim quotes verify production FastAPI & Postgres.",
        },
    )
    assert dec_res.status_code == 200
    assert dec_res.json()["decision"] == "SHORTLISTED"

    # 9. Preview Excel Export
    preview_res = await client.post(
        f"/api/v1/jobs/{job_id}/export/preview",
        headers=headers,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL", "include_contact_info": True},
    )
    assert preview_res.status_code == 200
    preview_data = preview_res.json()
    assert preview_data["candidate_count"] == 2
    assert "Candidate Rankings" in preview_data["included_sheets"]

    # 10. Download Excel Export
    download_res = await client.post(
        f"/api/v1/jobs/{job_id}/export/download",
        headers=headers,
        json={"screening_run_id": run_id, "workbook_type": "DETAILED", "scope": "ALL", "include_contact_info": True},
    )
    assert download_res.status_code == 200
    assert download_res.headers["content-type"] == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    assert len(download_res.content) > 1000
