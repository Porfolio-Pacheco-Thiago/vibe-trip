import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist


@pytest.mark.asyncio
async def test_get_current_user_as_tourist(client: AsyncClient, db_session: AsyncSession):
    """Test that a logged-in tourist can retrieve their own information."""
    # Create a tourist
    tourist = Tourist(
        email="tourist@example.com", hashed_password=hash_password("password123"), first_name="Test", last_name="Tourist", is_verified=True
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # Create access token for the tourist
    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    # Request user info
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == tourist.id
    assert data["email"] == tourist.email
    assert data["role"] == ROLES.TOURIST


@pytest.mark.asyncio
async def test_get_current_user_as_owner(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a logged-in owner can retrieve its own information."""
    # Create an owner
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="My Place",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create access token for the owner
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Request user info
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == owner.id
    assert data["email"] == owner.email
    assert data["name"] == owner.name
    assert data["role"] == ROLES.OWNER


@pytest.mark.asyncio
async def test_get_current_user_no_token(client: AsyncClient):
    """Test that accessing /me without a token fails."""
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 401
    # The API returns error message in Spanish
    assert "Credenciales no provistas" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_current_user_invalid_token(client: AsyncClient):
    """Test that accessing /me with an invalid token fails."""
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer invalidtoken"}
    )
    assert response.status_code == 401
    assert "Token inválido" in response.json()["detail"]