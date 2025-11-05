import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist


@pytest.mark.asyncio
async def test_get_current_user_as_tourist(client: AsyncClient, db_session: AsyncSession):
    """Test that a logged-in tourist can retrieve their own information."""
    # Create a tourist
    tourist = Tourist(
        email="tourist@example.com", hashed_password=hash_password("password123"), is_verified=True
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
async def test_get_current_user_as_establishment(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a logged-in establishment can retrieve its own information."""
    # Create an establishment
    establishment = Establishment(
        email="establishment@example.com",
        hashed_password=hash_password("password123"),
        name="My Place",
        is_verified=True,
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token for the establishment
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Request user info
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == establishment.id
    assert data["email"] == establishment.email
    assert data["name"] == establishment.name
    assert data["role"] == ROLES.ESTABLISHMENT


@pytest.mark.asyncio
async def test_get_current_user_no_token(client: AsyncClient):
    """Test that accessing /me without a token fails."""
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 403
    assert "Not authenticated" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_current_user_invalid_token(client: AsyncClient):
    """Test that accessing /me with an invalid token fails."""
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer invalidtoken"}
    )
    assert response.status_code == 401
    assert "Token inválido" in response.json()["detail"]