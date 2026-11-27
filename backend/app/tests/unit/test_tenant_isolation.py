import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_cross_tenant_access_forbidden(client: AsyncClient):
    # 1. Register User A
    user_a_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "usera@example.com", "password": "password123"},
    )
    assert user_a_res.status_code == 201

    login_a_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "usera@example.com", "password": "password123"},
    )
    assert login_a_res.status_code == 200
    token_a = login_a_res.json()["access_token"]

    # 2. Register User B
    user_b_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "userb@example.com", "password": "password123"},
    )
    assert user_b_res.status_code == 201

    login_b_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "userb@example.com", "password": "password123"},
    )
    assert login_b_res.status_code == 200
    token_b = login_b_res.json()["access_token"]

    # 3. User A creates a job
    job_res = await client.post(
        "/api/v1/jobs",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"title": "Confidential Staff Engineer", "department": "Core Platform"},
    )
    assert job_res.status_code == 201
    job_id = job_res.json()["id"]

    # 4. User B attempts to access User A's job -> MUST return 403 Forbidden!
    forbidden_res = await client.get(
        f"/api/v1/jobs/{job_id}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert forbidden_res.status_code == 403
    assert forbidden_res.json()["error"]["code"] == "UNAUTHORIZED_WORKSPACE_ACCESS"
