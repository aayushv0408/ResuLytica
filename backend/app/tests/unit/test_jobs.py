import pytest
from httpx import AsyncClient


async def get_auth_token(client: AsyncClient, email: str = "recruiter@talentlens.ai") -> str:
    await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password123"},
    )
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "password123"},
    )
    return login_resp.json()["access_token"]


@pytest.mark.asyncio
async def test_create_and_list_job_workspace(client: AsyncClient):
    token = await get_auth_token(client, "recruiter_jobs@talentlens.ai")
    headers = {"Authorization": f"Bearer {token}"}

    # Create workspace
    create_resp = await client.post(
        "/api/v1/jobs",
        headers=headers,
        json={
            "title": "Senior AI Systems Engineer",
            "department": "Engineering",
            "jd_raw_text": "Looking for an engineer skilled in Python, PyTorch, and Kubernetes.",
        },
    )
    assert create_resp.status_code == 201
    job_data = create_resp.json()
    assert job_data["title"] == "Senior AI Systems Engineer"
    assert job_data["job_code"].startswith("JOB-")
    assert job_data["status"] == "DRAFT"

    # List workspaces
    list_resp = await client.get("/api/v1/jobs", headers=headers)
    assert list_resp.status_code == 200
    jobs_list = list_resp.json()
    assert len(jobs_list) >= 1
    assert any(j["id"] == job_data["id"] for j in jobs_list)


@pytest.mark.asyncio
async def test_workspace_tenant_isolation(client: AsyncClient):
    token_a = await get_auth_token(client, "user_a@talentlens.ai")
    token_b = await get_auth_token(client, "user_b@talentlens.ai")

    # User A creates a job
    job_resp = await client.post(
        "/api/v1/jobs",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"title": "Confidential Role A"},
    )
    job_id = job_resp.json()["id"]

    # User B attempts to access User A's job -> 403 Forbidden
    access_resp = await client.get(
        f"/api/v1/jobs/{job_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert access_resp.status_code == 403
    assert access_resp.json()["error"]["code"] == "UNAUTHORIZED_WORKSPACE_ACCESS"


@pytest.mark.asyncio
async def test_approve_and_normalize_requirements(client: AsyncClient):
    token = await get_auth_token(client, "req_user@talentlens.ai")
    headers = {"Authorization": f"Bearer {token}"}

    # Create job
    job_resp = await client.post(
        "/api/v1/jobs",
        headers=headers,
        json={"title": "ML Engineer", "jd_raw_text": "Requirements: Python, Docker, PyTorch"},
    )
    job_id = job_resp.json()["id"]

    # Submit requirements with unnormalized weights (e.g. 5, 10, 5 = total 20)
    req_payload = {
        "requirements": [
            {
                "id": "req-001",
                "text": "3+ years Python experience",
                "category": "REQUIRED",
                "weight": 5.0,
                "mandatory": True,
            },
            {
                "id": "req-002",
                "text": "Experience deploying models with Docker & Kubernetes",
                "category": "EXPERIENCE",
                "weight": 10.0,
                "mandatory": False,
            },
            {
                "id": "req-003",
                "text": "Hands-on PyTorch or TensorFlow experience",
                "category": "REQUIRED",
                "weight": 5.0,
                "mandatory": False,
            },
        ]
    }

    approve_resp = await client.post(
        f"/api/v1/jobs/{job_id}/requirements/approve",
        headers=headers,
        json=req_payload,
    )
    assert approve_resp.status_code == 200
    data = approve_resp.json()
    assert data["version_number"] == 1
    
    # Check normalized weights (5/20 = 25%, 10/20 = 50%, 5/20 = 25%)
    weights = data["weights"]
    assert weights["req-001"] == 25.0
    assert weights["req-002"] == 50.0
    assert weights["req-003"] == 25.0
    assert sum(weights.values()) == 100.0

    # Verify job status transitioned to REQUIREMENTS_APPROVED
    job_check = await client.get(f"/api/v1/jobs/{job_id}", headers=headers)
    assert job_check.json()["status"] == "REQUIREMENTS_APPROVED"


@pytest.mark.asyncio
async def test_delete_job_workspace(client: AsyncClient):
    token = await get_auth_token(client, "delete_user@talentlens.ai")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create job
    create_resp = await client.post(
        "/api/v1/jobs",
        headers=headers,
        json={"title": "Temporary Role to Delete", "department": "Operations"},
    )
    assert create_resp.status_code == 201
    job_id = create_resp.json()["id"]

    # 2. Confirm it exists in list
    list_resp = await client.get("/api/v1/jobs", headers=headers)
    assert any(j["id"] == job_id for j in list_resp.json())

    # 3. Delete workspace
    delete_resp = await client.delete(f"/api/v1/jobs/{job_id}", headers=headers)
    assert delete_resp.status_code == 204

    # 4. Verify get job returns 404
    get_resp = await client.get(f"/api/v1/jobs/{job_id}", headers=headers)
    assert get_resp.status_code == 404

    # 5. Verify it is removed from list
    list_after = await client.get("/api/v1/jobs", headers=headers)
    assert not any(j["id"] == job_id for j in list_after.json())


@pytest.mark.asyncio
async def test_delete_job_workspace_unauthorized(client: AsyncClient):
    token_owner = await get_auth_token(client, "owner_del@talentlens.ai")
    token_other = await get_auth_token(client, "other_del@talentlens.ai")

    # Owner creates workspace
    create_resp = await client.post(
        "/api/v1/jobs",
        headers={"Authorization": f"Bearer {token_owner}"},
        json={"title": "Private Owner Workspace"},
    )
    job_id = create_resp.json()["id"]

    # Other user attempts to delete -> 403 Forbidden
    del_resp = await client.delete(
        f"/api/v1/jobs/{job_id}",
        headers={"Authorization": f"Bearer {token_other}"},
    )
    assert del_resp.status_code == 403

