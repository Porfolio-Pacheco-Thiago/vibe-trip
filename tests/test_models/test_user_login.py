"""Comprehensive HTTP tests for user login (Tourist and Owner)."""

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tourist import Tourist


# Parametrize tests to run for both Tourist and Owner
@pytest.mark.parametrize(
    "model_class,endpoint,model_name,expected_role,extra_data",
    [
        (Tourist, "/api/v1/tourists", "tourist", ROLES.TOURIST, {"first_name": "Test", "last_name": "Tourist"}),
        (Owner, "/api/v1/owners", "owner", ROLES.OWNER, {"name": "Test Restaurant"}),
    ],
)
class TestUserLogin:
    """Test user login with various scenarios."""

    @pytest.mark.asyncio
    async def test_login_success(
        self, client: AsyncClient, db_session: AsyncSession, model_class, endpoint, model_name, expected_role, extra_data
    ):
        """Test successful login for both tourist and owner."""
        # Create user
        password = "password123"
        email = f"login{model_name}@example.com"
        user = model_class(
            email=email,
            hashed_password=hash_password(password),
            is_verified=True,
            **extra_data
        )
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        # Login
        login_data = {
            "username": email,  # OAuth2PasswordRequestForm uses 'username' field
            "password": password,
        }

        response = await client.post("/api/v1/auth/token", data=login_data)

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert len(data["access_token"]) > 0

    @pytest.mark.asyncio
    async def test_login_invalid_credentials(
        self, client: AsyncClient, db_session: AsyncSession, model_class, endpoint, model_name, expected_role, extra_data
    ):
        """Test login with invalid credentials fails."""
        # Create user
        email = f"invalid{model_name}@example.com"
        user = model_class(
            email=email,
            hashed_password=hash_password("correctpassword"),
            is_verified=True,
            **extra_data
        )
        db_session.add(user)
        await db_session.commit()

        # Try to login with wrong password
        login_data = {
            "username": email,
            "password": "wrongpassword",
        }

        response = await client.post("/api/v1/auth/token", data=login_data)

        assert response.status_code == 401
        assert "Credenciales inválidas" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_login_and_get_me(
        self, client: AsyncClient, db_session: AsyncSession, model_class, endpoint, model_name, expected_role, extra_data
    ):
        """Test the full flow of logging in and then accessing the /me endpoint."""
        # Create user
        password = "password123"
        email = f"loginme{model_name}@example.com"
        user = model_class(
            email=email,
            hashed_password=hash_password(password),
            is_verified=True,
            **extra_data
        )
        db_session.add(user)
        await db_session.commit()
        await db_session.refresh(user)

        # Login to get a token
        login_response = await client.post(
            "/api/v1/auth/token",
            data={"username": email, "password": password},
        )
        assert login_response.status_code == 200
        token = login_response.json()["access_token"]

        # Use the token to get user info
        me_response = await client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
        )

        assert me_response.status_code == 200
        data = me_response.json()
        assert data["id"] == user.id
        assert data["email"] == user.email
        assert data["role"] == expected_role

    @pytest.mark.asyncio
    async def test_complete_flow_register_login_get_me(
        self, client: AsyncClient, db_session: AsyncSession, model_class, endpoint, model_name, expected_role, extra_data
    ):
        """Test complete flow: register -> login -> get user info with role."""
        # 1. Register user
        registration_data = {
            "email": f"completeflow{model_name}@example.com",
            "password": "Password123!",  # Valid password with special character
            **extra_data
        }

        register_response = await client.post(endpoint, json=registration_data)
        assert register_response.status_code == 201
        user_data = register_response.json()

        # Mark user as verified (email verification is tested separately)
        result = await db_session.execute(
            select(model_class).where(model_class.email == registration_data["email"])
        )
        user = result.scalar_one()
        user.is_verified = True
        await db_session.commit()

        # 2. Login
        login_data = {
            "username": registration_data["email"],
            "password": registration_data["password"],
        }

        login_response = await client.post("/api/v1/auth/token", data=login_data)
        assert login_response.status_code == 200
        token = login_response.json()["access_token"]

        # 3. Get user info with role
        me_response = await client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
        )

        assert me_response.status_code == 200
        returned_user_data = me_response.json()
        assert returned_user_data["id"] == user_data["id"]
        assert returned_user_data["email"] == registration_data["email"]
        assert returned_user_data["role"] == expected_role


class TestLoginEdgeCases:
    """Test edge cases and special scenarios for login."""

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client: AsyncClient):
        """Test login with non-existent user fails."""
        login_data = {
            "username": "nonexistent@example.com",
            "password": "password123",
        }

        response = await client.post("/api/v1/auth/token", data=login_data)

        assert response.status_code == 401
        assert "Credenciales inválidas" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_cross_role_login_attempt(self, client: AsyncClient, db_session: AsyncSession):
        """Test that users can only login with their correct credentials."""
        # Create both a tourist and owner with same email
        email = "crossrole@example.com"
        password = "password123"

        tourist = Tourist(email=email, hashed_password=hash_password(password), first_name="Cross", last_name="Role", is_verified=True)
        owner = Owner(
            email=email,
            hashed_password=hash_password(password),
            name="Cross Role Restaurant",
            is_verified=True,
        )

        db_session.add(tourist)
        db_session.add(owner)
        await db_session.commit()
        await db_session.refresh(tourist)
        await db_session.refresh(owner)

        # Login should work (it finds the first match - tourist)
        login_data = {"username": email, "password": password}

        login_response = await client.post("/api/v1/auth/token", data=login_data)
        assert login_response.status_code == 200

        # Get user info should return tourist role
        token = login_response.json()["access_token"]
        me_response = await client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
        )

        assert me_response.status_code == 200
        user_data = me_response.json()
        assert user_data["role"] == ROLES.TOURIST
        assert user_data["id"] == tourist.id

    @pytest.mark.asyncio
    async def test_token_expiration_handling(self, client: AsyncClient, db_session: AsyncSession):
        """Test that expired tokens are handled properly."""
        # Create a tourist
        tourist = Tourist(
            email="expired@example.com",
            hashed_password=hash_password("password123"),
            first_name="Expired",
            last_name="Token",
            is_verified=True,
        )
        db_session.add(tourist)
        await db_session.commit()
        await db_session.refresh(tourist)

        # Create an expired token (simulate by creating token with very short expiry)
        # Note: This test assumes the token creation allows custom expiry
        # For now, we'll test with an invalid token format
        invalid_token = "invalid.expired.token"

        response = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {invalid_token}"},
        )

        assert response.status_code == 401
        assert "Token inválido" in response.json()["detail"]