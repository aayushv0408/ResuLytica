import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_user_success(client: AsyncClient):
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": "recruiter@talentlens.ai", "password": "securepassword123"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "recruiter@talentlens.ai"
    assert data["role"] == "RECRUITER"
    assert "id" in data


@pytest.mark.asyncio
async def test_register_duplicate_user_fails(client: AsyncClient):
    # Register once
    await client.post(
        "/api/v1/auth/register",
        json={"email": "duplicate@talentlens.ai", "password": "securepassword123"},
    )
    # Register again with same email
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": "duplicate@talentlens.ai", "password": "anotherpassword"},
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "DUPLICATE_ENTITY"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    await client.post(
        "/api/v1/auth/register",
        json={"email": "login_user@talentlens.ai", "password": "correctpassword"},
    )
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "login_user@talentlens.ai", "password": "correctpassword"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["email"] == "login_user@talentlens.ai"


@pytest.mark.asyncio
async def test_login_invalid_credentials_fails(client: AsyncClient):
    await client.post(
        "/api/v1/auth/register",
        json={"email": "login_fail@talentlens.ai", "password": "correctpassword"},
    )
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "login_fail@talentlens.ai", "password": "wrongpassword"},
    )
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


@pytest.mark.asyncio
async def test_get_me_protected_route(client: AsyncClient):
    # Without token -> 401
    unauth_resp = await client.get("/api/v1/auth/me")
    assert unauth_resp.status_code == 401

    # Register and login
    await client.post(
        "/api/v1/auth/register",
        json={"email": "me_user@talentlens.ai", "password": "password123"},
    )
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "me_user@talentlens.ai", "password": "password123"},
    )
    token = login_resp.json()["access_token"]

    # With token -> 200
    auth_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert auth_resp.status_code == 200
    assert auth_resp.json()["email"] == "me_user@talentlens.ai"
