"""
Tests for email verification enforcement during login.
Tests the US-45 feature: users must verify their email before being able to login.
"""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta, timezone

from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.security import hash_password


@pytest.mark.asyncio
async def test_login_unverified_tourist_should_fail(client: AsyncClient, db_session: AsyncSession):
    """Test: unverified tourist cannot login"""
    # Create an unverified tourist
    tourist = Tourist(
        email="unverified_tourist@example.com",
        hashed_password=hash_password("TestPassword123!"),
        is_verified=False,
        verification_code="ABC123",
        code_expiration=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db_session.add(tourist)
    await db_session.commit()

    # Try to login
    login_data = {
        "username": "unverified_tourist@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)

    # Should fail with 401 status
    assert response.status_code == 401
    assert response.json()["detail"] == "El mail no se ha verificado"


@pytest.mark.asyncio
async def test_login_verified_tourist_should_succeed(client: AsyncClient, db_session: AsyncSession):
    """Test: verified tourist can login successfully"""
    # Create a verified tourist
    tourist = Tourist(
        email="verified_tourist@example.com",
        hashed_password=hash_password("TestPassword123!"),
        is_verified=True,
        verification_code=None,
        code_expiration=None,
    )
    db_session.add(tourist)
    await db_session.commit()

    # Login should succeed
    login_data = {
        "username": "verified_tourist@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)

    # Should succeed with 200 status
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 0


@pytest.mark.asyncio
async def test_login_unverified_establishment_should_fail(client: AsyncClient, db_session: AsyncSession):
    """Test: unverified establishment cannot login"""
    # Create an unverified establishment
    establishment = Establishment(
        email="unverified_establishment@example.com",
        hashed_password=hash_password("TestPassword123!"),
        name="Test Restaurant",
        is_verified=False,
        verification_code="XYZ789",
        code_expiration=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db_session.add(establishment)
    await db_session.commit()

    # Try to login
    login_data = {
        "username": "unverified_establishment@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)

    # Should fail with 401 status
    assert response.status_code == 401
    assert response.json()["detail"] == "El mail no se ha verificado"


@pytest.mark.asyncio
async def test_login_verified_establishment_should_succeed(client: AsyncClient, db_session: AsyncSession):
    """Test: verified establishment can login successfully"""
    # Create a verified establishment
    establishment = Establishment(
        email="verified_establishment@example.com",
        hashed_password=hash_password("TestPassword123!"),
        name="Test Restaurant",
        is_verified=True,
        verification_code=None,
        code_expiration=None,
    )
    db_session.add(establishment)
    await db_session.commit()

    # Login should succeed
    login_data = {
        "username": "verified_establishment@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)

    # Should succeed with 200 status
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 0


@pytest.mark.asyncio
async def test_verify_email_then_login_tourist(client: AsyncClient, db_session: AsyncSession):
    """Test: full flow - create unverified tourist, verify email, then login"""
    # Create an unverified tourist
    tourist = Tourist(
        email="flow_tourist@example.com",
        hashed_password=hash_password("TestPassword123!"),
        is_verified=False,
        verification_code="VERIFY1",
        code_expiration=datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=10),
    )
    db_session.add(tourist)
    await db_session.commit()

    # Try to login before verification - should fail
    login_data = {
        "username": "flow_tourist@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)
    assert response.status_code == 401
    assert response.json()["detail"] == "El mail no se ha verificado"

    # Verify email
    verify_response = await client.post(
        "/api/v1/auth/verify/email",
        params={"email": "flow_tourist@example.com", "code": "VERIFY1"}
    )
    assert verify_response.status_code == 200
    assert verify_response.json()["message"] == "Cuenta verificada correctamente"

    # Try to login after verification - should succeed
    response = await client.post("/api/v1/auth/token", data=login_data)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_verify_email_then_login_establishment(client: AsyncClient, db_session: AsyncSession):
    """Test: full flow - create unverified establishment, verify email, then login"""
    # Create an unverified establishment
    establishment = Establishment(
        email="flow_establishment@example.com",
        hashed_password=hash_password("TestPassword123!"),
        name="Flow Restaurant",
        is_verified=False,
        verification_code="VERIFY2",
        code_expiration=datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(minutes=10),
    )
    db_session.add(establishment)
    await db_session.commit()

    # Try to login before verification - should fail
    login_data = {
        "username": "flow_establishment@example.com",
        "password": "TestPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)
    assert response.status_code == 401
    assert response.json()["detail"] == "El mail no se ha verificado"

    # Verify email
    verify_response = await client.post(
        "/api/v1/auth/verify/email",
        params={"email": "flow_establishment@example.com", "code": "VERIFY2"}
    )
    assert verify_response.status_code == 200
    assert verify_response.json()["message"] == "Cuenta verificada correctamente"

    # Try to login after verification - should succeed
    response = await client.post("/api/v1/auth/token", data=login_data)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_login_with_wrong_password_unverified_user(client: AsyncClient, db_session: AsyncSession):
    """Test: unverified user with wrong password gets invalid credentials error, not verification error"""
    # Create an unverified tourist
    tourist = Tourist(
        email="wrong_password@example.com",
        hashed_password=hash_password("CorrectPassword123!"),
        is_verified=False,
        verification_code="ABC123",
        code_expiration=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db_session.add(tourist)
    await db_session.commit()

    # Try to login with wrong password
    login_data = {
        "username": "wrong_password@example.com",
        "password": "WrongPassword123!",
    }
    response = await client.post("/api/v1/auth/token", data=login_data)

    # Should fail with invalid credentials, not verification error
    assert response.status_code == 401
    assert response.json()["detail"] == "Credenciales inválidas"
