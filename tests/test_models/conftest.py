"""Shared fixtures and configuration for model tests."""

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from httpx import AsyncClient
import uuid

from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.core.security import hash_password


# Owner fixtures
@pytest.fixture
def valid_owner_creation_data():
    """Provide valid data for creating an Owner."""
    return {
        "email": "owner@example.com",
        "password": "password_123",
        "name": "Test Owner"
    }


@pytest.fixture
def valid_owner_db_data():
    """Provide valid data for creating an Owner."""
    return {
        "email": "owner@example.com",
        "hashed_password": "hashed_password_123",
        "name": "Test Owner"
    }

@pytest_asyncio.fixture
async def owner_in_db(db_session: AsyncSession, valid_owner_db_data):
    """Create and return an Owner saved in the database."""
    owner = Owner(**valid_owner_db_data)
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    return owner


# Tourist fixtures
@pytest.fixture
def valid_tourist_creation_data():
    """Provide valid data for creating a Tourist."""
    return {
        "email": "tourist@example.com",
        "password": "password_456",
        "first_name": "Test",
        "last_name": "Tourist"
    }

@pytest.fixture
def valid_tourist_db_data():
    """Provide valid data for creating a Tourist."""
    return {
        "email": "tourist@example.com",
        "hashed_password": "hashed_password_456",
        "first_name": "Test",
        "last_name": "Tourist"
    }

@pytest_asyncio.fixture
async def tourist_in_db(db_session: AsyncSession, valid_tourist_db_data):
    """Create and return a Tourist saved in the database."""
    tourist = Tourist(**valid_tourist_db_data)
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    return tourist


@pytest.fixture
def boundary_string_data():
    """Provide boundary test data for string fields."""
    return {
        "min_password_length": 8,  # Minimum length for password
        "max_password_length": 255,  # Maximum length for password
    }


@pytest_asyncio.fixture
async def logged_in_user(request: pytest.FixtureRequest, client: AsyncClient, db_session: AsyncSession):
    """Parametrized fixture that logs in either a tourist or owner based on request.param.

    Usage: parametrize tests with indirect=["logged_in_user"], passing "tourist" or "owner".
    Returns same dict shape as other fixtures: model_class, user, email, password, token, headers.
    """
    role = request.param
    assert role in ("tourist", "owner"), "logged_in_user expects 'tourist' or 'owner'"

    email = f"{role}_{uuid.uuid4().hex[:8]}@example.com"
    password = "Password123!"

    if role == "tourist":
        user = Tourist(email=email, hashed_password=hash_password(password), first_name="Test", last_name="User", is_verified=True)
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)
    else:
        user = Owner(
            email=email,
            hashed_password=hash_password(password),
            name="Test Restaurant",
            is_verified=True,
        )
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

    resp = await client.post("/api/v1/auth/token", data={"username": email, "password": password})
    assert resp.status_code == 200
    token = resp.json()["access_token"]

    return {
        "model_class": Tourist if role == "tourist" else Owner,
        "user": user,
        "email": email,
        "password": password,
        "token": token,
        "headers": {"Authorization": f"Bearer {token}"},
    }