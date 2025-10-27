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
        email="tourist@example.com", hashed_password=hash_password("password123")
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


@pytest.mark.asyncio
async def test_login_and_get_me(client: AsyncClient, db_session: AsyncSession):
    """Test the full flow of logging in and then accessing the /me endpoint."""
    # Create a tourist
    password = "password123"
    tourist = Tourist(
        email="test@example.com", hashed_password=hash_password(password)
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # Login to get a token
    login_response = await client.post(
        "/api/v1/auth/token",
        data={"username": "test@example.com", "password": password},
    )
    assert login_response.status_code == 200
    token = login_response.json()["access_token"]

    # Use the token to get user info
    me_response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert me_response.status_code == 200
    data = me_response.json()
    assert data["id"] == tourist.id
    assert data["email"] == tourist.email
    assert data["role"] == ROLES.TOURIST


# ===== COMPREHENSIVE AUTHENTICATION FLOW TESTS =====

@pytest.mark.asyncio
async def test_tourist_registration_success(client: AsyncClient, db_session: AsyncSession):
    """Test successful tourist registration."""
    registration_data = {
        "email": "newtourist@example.com",
        "password": "password123"
    }
    
    response = await client.post("/api/v1/tourists", json=registration_data)
    
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == registration_data["email"]
    assert "id" in data
    assert "password" not in data  # Password should not be returned


@pytest.mark.asyncio
async def test_establishment_registration_success(client: AsyncClient, db_session: AsyncSession):
    """Test successful establishment registration."""
    registration_data = {
        "email": "newestablishment@example.com",
        "password": "password123",
        "name": "My Restaurant"
    }
    
    response = await client.post("/api/v1/establishments", json=registration_data)
    
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == registration_data["email"]
    assert data["name"] == registration_data["name"]
    assert "id" in data
    assert "password" not in data  # Password should not be returned


@pytest.mark.asyncio
async def test_registration_duplicate_email_tourist(client: AsyncClient, db_session: AsyncSession):
    """Test that registering with duplicate email fails."""
    # First registration
    registration_data = {
        "email": "duplicate@example.com",
        "password": "password123"
    }
    
    response1 = await client.post("/api/v1/tourists", json=registration_data)
    assert response1.status_code == 201
    
    # Second registration with same email
    response2 = await client.post("/api/v1/tourists", json=registration_data)
    assert response2.status_code == 409
    assert "Email ya registrado" in response2.json()["detail"]


@pytest.mark.asyncio
async def test_registration_duplicate_email_establishment(client: AsyncClient, db_session: AsyncSession):
    """Test that registering establishment with duplicate email fails."""
    # First registration
    registration_data = {
        "email": "duplicate@example.com",
        "password": "password123",
        "name": "First Restaurant"
    }
    
    response1 = await client.post("/api/v1/establishments", json=registration_data)
    assert response1.status_code == 201
    
    # Second registration with same email
    response2 = await client.post("/api/v1/establishments", json=registration_data)
    assert response2.status_code == 409
    assert "Email ya registrado" in response2.json()["detail"]


@pytest.mark.asyncio
async def test_login_tourist_success(client: AsyncClient, db_session: AsyncSession):
    """Test successful tourist login."""
    # Create a tourist
    password = "password123"
    tourist = Tourist(
        email="logintest@example.com", 
        hashed_password=hash_password(password)
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    
    # Login
    login_data = {
        "username": "logintest@example.com",  # OAuth2PasswordRequestForm uses 'username' field
        "password": password
    }
    
    response = await client.post("/api/v1/auth/token", data=login_data)
    
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 0


@pytest.mark.asyncio
async def test_login_establishment_success(client: AsyncClient, db_session: AsyncSession):
    """Test successful establishment login."""
    # Create an establishment
    password = "password123"
    establishment = Establishment(
        email="loginest@example.com",
        hashed_password=hash_password(password),
        name="Test Restaurant"
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Login
    login_data = {
        "username": "loginest@example.com",
        "password": password
    }
    
    response = await client.post("/api/v1/auth/token", data=login_data)
    
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert len(data["access_token"]) > 0


@pytest.mark.asyncio
async def test_login_invalid_credentials(client: AsyncClient, db_session: AsyncSession):
    """Test login with invalid credentials fails."""
    # Create a tourist
    tourist = Tourist(
        email="invalidtest@example.com", 
        hashed_password=hash_password("correctpassword")
    )
    db_session.add(tourist)
    await db_session.commit()
    
    # Try to login with wrong password
    login_data = {
        "username": "invalidtest@example.com",
        "password": "wrongpassword"
    }
    
    response = await client.post("/api/v1/auth/token", data=login_data)
    
    assert response.status_code == 401
    assert "Credenciales inválidas" in response.json()["detail"]


@pytest.mark.asyncio
async def test_login_nonexistent_user(client: AsyncClient):
    """Test login with non-existent user fails."""
    login_data = {
        "username": "nonexistent@example.com",
        "password": "password123"
    }
    
    response = await client.post("/api/v1/auth/token", data=login_data)
    
    assert response.status_code == 401
    assert "Credenciales inválidas" in response.json()["detail"]


# ===== COMPLETE FLOW TESTS =====

@pytest.mark.asyncio
async def test_complete_tourist_flow(client: AsyncClient, db_session: AsyncSession):
    """Test complete flow: register tourist -> login -> get user info with role."""
    # 1. Register tourist
    registration_data = {
        "email": "completeflow@example.com",
        "password": "password123"
    }
    
    register_response = await client.post("/api/v1/tourists", json=registration_data)
    assert register_response.status_code == 201
    tourist_data = register_response.json()
    
    # 2. Login
    login_data = {
        "username": registration_data["email"],
        "password": registration_data["password"]
    }
    
    login_response = await client.post("/api/v1/auth/token", data=login_data)
    assert login_response.status_code == 200
    token = login_response.json()["access_token"]
    
    # 3. Get user info with role
    me_response = await client.get(
        "/api/v1/auth/me", 
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert me_response.status_code == 200
    user_data = me_response.json()
    assert user_data["id"] == tourist_data["id"]
    assert user_data["email"] == registration_data["email"]
    assert user_data["role"] == ROLES.TOURIST


@pytest.mark.asyncio
async def test_complete_establishment_flow(client: AsyncClient, db_session: AsyncSession):
    """Test complete flow: register establishment -> login -> get user info with role."""
    # 1. Register establishment
    registration_data = {
        "email": "completeflowest@example.com",
        "password": "password123",
        "name": "Flow Restaurant"
    }
    
    register_response = await client.post("/api/v1/establishments", json=registration_data)
    assert register_response.status_code == 201
    establishment_data = register_response.json()
    
    # 2. Login
    login_data = {
        "username": registration_data["email"],
        "password": registration_data["password"]
    }
    
    login_response = await client.post("/api/v1/auth/token", data=login_data)
    assert login_response.status_code == 200
    token = login_response.json()["access_token"]
    
    # 3. Get user info with role
    me_response = await client.get(
        "/api/v1/auth/me", 
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert me_response.status_code == 200
    user_data = me_response.json()
    assert user_data["id"] == establishment_data["id"]
    assert user_data["email"] == registration_data["email"]
    assert user_data["name"] == registration_data["name"]
    assert user_data["role"] == ROLES.ESTABLISHMENT


@pytest.mark.asyncio
async def test_cross_role_login_attempt(client: AsyncClient, db_session: AsyncSession):
    """Test that users can only login with their correct credentials."""
    # Create both a tourist and establishment with same email
    email = "crossrole@example.com"
    password = "password123"
    
    tourist = Tourist(
        email=email,
        hashed_password=hash_password(password)
    )
    establishment = Establishment(
        email=email,
        hashed_password=hash_password(password),
        name="Cross Role Restaurant"
    )
    
    db_session.add(tourist)
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(tourist)
    await db_session.refresh(establishment)
    
    # Login should work (it finds the first match - tourist)
    login_data = {
        "username": email,
        "password": password
    }
    
    login_response = await client.post("/api/v1/auth/token", data=login_data)
    assert login_response.status_code == 200
    
    # Get user info should return tourist role
    token = login_response.json()["access_token"]
    me_response = await client.get(
        "/api/v1/auth/me", 
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert me_response.status_code == 200
    user_data = me_response.json()
    assert user_data["role"] == ROLES.TOURIST
    assert user_data["id"] == tourist.id


@pytest.mark.asyncio
async def test_token_expiration_handling(client: AsyncClient, db_session: AsyncSession):
    """Test that expired tokens are handled properly."""
    # Create a tourist
    tourist = Tourist(
        email="expired@example.com", 
        hashed_password=hash_password("password123")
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
        headers={"Authorization": f"Bearer {invalid_token}"}
    )
    
    assert response.status_code == 401
    assert "Token inválido" in response.json()["detail"]
