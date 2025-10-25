"""Shared fixtures and configuration for model tests."""

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist


# Establishment fixtures
@pytest.fixture
def valid_establishment_creation_data():
    """Provide valid data for creating an Establishment."""
    return {
        "email": "establishment@example.com",
        "password": "password_123"
    }


@pytest.fixture
def valid_establishment_db_data():
    """Provide valid data for creating an Establishment."""
    return {
        "email": "establishment@example.com",
        "hashed_password": "hashed_password_123"
    }

@pytest_asyncio.fixture
async def establishment_in_db(db_session: AsyncSession, valid_establishment_db_data):
    """Create and return an Establishment saved in the database."""
    establishment = Establishment(**valid_establishment_db_data)
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    return establishment


# Tourist fixtures
@pytest.fixture
def valid_tourist_creation_data():
    """Provide valid data for creating a Tourist."""
    return {
        "email": "tourist@example.com",
        "password": "password_456"
    }

@pytest.fixture
def valid_tourist_db_data():
    """Provide valid data for creating a Tourist."""
    return {
        "email": "tourist@example.com",
        "hashed_password": "hashed_password_456"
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
        "max_email": "test@" + "a" * 245 + ".com",  # Maximum length for email (255)
        "over_max_email": "test@" + "a" * 246 + ".com",  # Over maximum length for email
        "max_password": "1_" + "M" * 253,  # Maximum length for password (255)
        "over_max_password": "1_" + "O" * 254,  # Over maximum length for password
    }