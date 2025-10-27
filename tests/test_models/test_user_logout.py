"""HTTP-level tests for logout-related behavior for Tourist and Establishment.

Since logout is client-side (token removal) in the MVP, we validate that:
- Access to protected resources requires a token
- Discarding the token on one device doesn't affect other devices' tokens
- User records persist and can be used to login again
"""

import pytest
from httpx import AsyncClient
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.tourist import Tourist


@pytest.mark.parametrize(
    "logged_in_user,expected_role",
    [
        ("tourist", ROLES.TOURIST),
        ("establishment", ROLES.ESTABLISHMENT),
    ],
    indirect=["logged_in_user"],
)
class TestUserLogoutBehavior:
    """Test app-level behavior that supports client-side logout semantics."""

    @pytest.mark.asyncio
    async def test_logout_revokes_access_on_current_device(
        self,
        client: AsyncClient,
        db_session: AsyncSession,
        logged_in_user,
        expected_role,
    ):
        """After discarding the token, protected endpoints should not be accessible without it."""
        logged = logged_in_user

        # With token: access is allowed
        me_ok = await client.get("/api/v1/auth/me", headers=logged["headers"])
        assert me_ok.status_code == 200

        # Simulate logout on this device: client drops token and calls without Authorization header
        me_no_token = await client.get("/api/v1/auth/me")
        assert me_no_token.status_code == 403  # Not authenticated (HTTPBearer)

    @pytest.mark.asyncio
    async def test_logout_only_affects_current_device(
        self,
        client: AsyncClient,
        db_session: AsyncSession,
        logged_in_user,
        expected_role,
    ):
        """Dropping a token on one device doesn't invalidate tokens on other devices (MVP behavior)."""
        logged = logged_in_user

        # Device A has token from fixture
        token_a = logged["token"]
        # Device B login
        login_b = await client.post(
            "/api/v1/auth/token", data={"username": logged["email"], "password": logged["password"]}
        )
        assert login_b.status_code == 200
        token_b = login_b.json()["access_token"]

        # Both devices can access initially
        me_a = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        me_b = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"})
        assert me_a.status_code == 200
        assert me_b.status_code == 200

        # Device A logs out by discarding token (do a call without it)
        me_after_logout_a = await client.get("/api/v1/auth/me")
        assert me_after_logout_a.status_code == 403

        # Device B remains authenticated with its own token
        me_b_still_ok = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"})
        assert me_b_still_ok.status_code == 200

    @pytest.mark.asyncio
    async def test_user_record_persists_after_logout(
        self,
        client: AsyncClient,
        db_session: AsyncSession,
        logged_in_user,
        expected_role,
    ):
        """After client-side logout, the user record should remain intact and queryable."""
        logged = logged_in_user

        # Call without token simulating logout
        me_no_token = await client.get("/api/v1/auth/me")
        assert me_no_token.status_code == 403

        # DB: user still exists
        model_class = logged["model_class"]
        email = logged["email"]
        user = logged["user"]
        count_res = await db_session.execute(
            select(func.count()).select_from(model_class).where(model_class.email == email)
        )
        assert count_res.scalar_one() == 1

        q = await db_session.execute(select(model_class).where(model_class.email == email))
        persisted = q.scalar_one_or_none()
        assert persisted is not None
        assert persisted.id == user.id

    @pytest.mark.asyncio
    async def test_user_can_log_back_in_after_logout(
        self,
        client: AsyncClient,
        db_session: AsyncSession,
        logged_in_user,
        expected_role,
    ):
        """After dropping the token, the user can login again and access protected endpoints."""
        logged = logged_in_user
        email = logged["email"]
        password = logged["password"]
        user = logged["user"]

        # Simulated logout: just don't send token anymore
        me_no_token = await client.get("/api/v1/auth/me")
        assert me_no_token.status_code == 403

        # Log in again
        second_login = await client.post("/api/v1/auth/token", data={"username": email, "password": password})
        assert second_login.status_code == 200
        token2 = second_login.json()["access_token"]

        # Access protected endpoint with the new token
        me_ok = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token2}"})
        assert me_ok.status_code == 200
        body = me_ok.json()
        assert body["id"] == user.id
        assert body["email"] == email
        assert body["role"] == expected_role
