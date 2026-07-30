"""Test configuration and fixtures for vibetrip-backend tests."""

import os

# Set environment variables BEFORE any imports
# This ensures SUPPRESS_SEND is set when mailer.py is imported
os.environ["SUPPRESS_SEND"] = "true"
# Override DATABASE_URL for tests to use in-memory SQLite
# This must be set before importing anything that uses settings.DATABASE_URL
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"

import pytest
import pytest_asyncio
from typing import AsyncGenerator
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from vibetrip_backend.main import app
from vibetrip_backend.db.base import Base
from vibetrip_backend.db.session import get_session
from vibetrip_backend.core.code_generator import generate_unique_verification_code
import vibetrip_backend.models  # Import all models to register them with SQLAlchemy


# Use an in-memory SQLite database for tests
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

# Create test engine
test_engine = create_async_engine(
    TEST_DATABASE_URL,
    echo=False,
)

# Create test session factory
TestSessionLocal = async_sessionmaker[AsyncSession](
    test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


@pytest_asyncio.fixture(scope="function")
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Create a fresh database session for each test."""
    # Create all tables
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Create a new session for the test
    async with TestSessionLocal() as session:
        yield session

    # Drop all tables after the test
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    """Create an async test client with a test database session."""

    async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
        yield db_session

    app.dependency_overrides[get_session] = override_get_session

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as test_client:
        yield test_client

    app.dependency_overrides.clear()


async def generate_test_verification_code(session: AsyncSession) -> str:
    """Helper function to generate a unique verification code for tests."""
    return await generate_unique_verification_code(session)
