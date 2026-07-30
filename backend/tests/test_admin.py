"""Tests for admin account functionality."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.admin import Admin
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.tourist import Tourist


@pytest.mark.asyncio
async def test_register_admin_success(client: AsyncClient, db_session: AsyncSession):
    """Test admin registration with simple credentials."""
    response = await client.post(
        "/api/v1/auth/admin/register",
        json={"username": "admin1", "password": "simplepass"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["username"] == "admin1"
    assert "id" in data
    assert "password" not in data
    assert "hashed_password" not in data


@pytest.mark.asyncio
async def test_register_admin_duplicate_username(client: AsyncClient, db_session: AsyncSession):
    """Test that duplicate admin username fails."""
    # Register first admin
    response = await client.post(
        "/api/v1/auth/admin/register",
        json={"username": "admin1", "password": "pass1"},
    )
    assert response.status_code == 201

    # Try to register with same username
    response = await client.post(
        "/api/v1/auth/admin/register",
        json={"username": "admin1", "password": "pass2"},
    )
    assert response.status_code == 409
    assert "Username ya registrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_admin_login_success(client: AsyncClient, db_session: AsyncSession):
    """Test admin can login with username and password."""
    # Create admin directly in database
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()

    # Login
    response = await client.post(
        "/api/v1/auth/token",
        data={"username": "testadmin", "password": "adminpass"},
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_admin_get_me(client: AsyncClient, db_session: AsyncSession):
    """Test admin can get their own info via /me endpoint."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create access token for the admin
    token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Request user info
    response = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == admin.id
    assert data["username"] == admin.username
    assert data["role"] == ROLES.ADMIN


@pytest.mark.asyncio
async def test_admin_access_owner_endpoint(client: AsyncClient, db_session: AsyncSession):
    """Test that admin can access owner-restricted endpoints."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create an owner and restaurant
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="123 Test St",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Try to access the restaurant (GET should work for all)
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert response.status_code == 200


@pytest.mark.asyncio
async def test_admin_cannot_create_tourist_resources(client: AsyncClient, db_session: AsyncSession):
    """Test that admin cannot use endpoints that require tourist role (non-GET)."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Create an owner and restaurant for the test
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="123 Test St",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Try to create a review (should fail because it requires tourist role)
    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json={
            "title": "Great place",
            "description": "Loved it!",
            "rating": 5,
        },
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    # Should be forbidden because admin cannot access tourist endpoints
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_admin_no_password_rules(client: AsyncClient, db_session: AsyncSession):
    """Test that admin registration doesn't enforce password security rules."""
    # Simple password without special characters or numbers
    response = await client.post(
        "/api/v1/auth/admin/register",
        json={"username": "admin_simple", "password": "abc"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["username"] == "admin_simple"


# =====================
# Admin endpoint tests with tourist_id parameter
# =====================

@pytest.mark.asyncio
async def test_admin_create_review_on_behalf_of_tourist(client: AsyncClient, db_session: AsyncSession):
    """Test admin can create a review on behalf of a tourist using dedicated endpoint."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create a tourist
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # Create owner and restaurant
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="123 Test St",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Admin creates a review on behalf of the tourist
    response = await client.post(
        f"/api/v1/admin/tourists/{tourist.id}/restaurants/{restaurant.id}/reviews",
        json={
            "title": "Great place",
            "description": "Loved it!",
            "rating": 5,
        },
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Great place"
    assert data["tourist_id"] == tourist.id


@pytest.mark.asyncio
async def test_admin_get_tourist_reservations(client: AsyncClient, db_session: AsyncSession):
    """Test admin can get a tourist's reservations."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create a tourist
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Admin gets tourist's reservations (empty list is fine)
    response = await client.get(
        f"/api/v1/admin/tourists/{tourist.id}/reservations",
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.asyncio
async def test_admin_endpoint_requires_admin_role(client: AsyncClient, db_session: AsyncSession):
    """Test that admin endpoints require admin role."""
    # Create a tourist
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    # Create access token for tourist
    tourist_token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    # Tourist tries to use admin endpoint (should fail)
    response = await client.get(
        f"/api/v1/admin/tourists/{tourist.id}/reservations",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_admin_endpoint_validates_tourist_exists(client: AsyncClient, db_session: AsyncSession):
    """Test that admin endpoints validate tourist_id exists."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Try to access non-existent tourist
    response = await client.get(
        "/api/v1/admin/tourists/99999/reservations",
        headers={"Authorization": f"Bearer {admin_token}"},
    )

    assert response.status_code == 404
    assert "Turista con id 99999 no encontrado" in response.json()["detail"]


# =====================
# Admin Owner Endpoint Tests
# =====================

@pytest.mark.asyncio
async def test_admin_create_restaurant_on_behalf_of_owner(client: AsyncClient, db_session: AsyncSession):
    """Test admin can create a restaurant on behalf of an owner."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create owner
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Admin creates restaurant on behalf of owner
    response = await client.post(
        f"/api/v1/admin/owners/{owner.id}/restaurants",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "title": "Test Restaurant",
            "description": "A great restaurant",
            "capacity": 50,
            "contact_email": "test@restaurant.com",
            "country": "Argentina",
            "locality": "Buenos Aires",
            "place_id": "ChIJ1234567890",
            "postal_code": "C1234ABC",
            "additional_info": "Near the park",
            "formatted_address": "123 Main Street, Buenos Aires, Argentina",
            "latitude": -34.6037,
            "longitude": -58.3816,
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Restaurant"
    assert data["owner_id"] == owner.id


@pytest.mark.asyncio
async def test_admin_update_restaurant(client: AsyncClient, db_session: AsyncSession):
    """Test admin can update a restaurant."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create owner
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create restaurant with required fields
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Old Title",
        description="Old Description",
        capacity=50,
        contact_email="test@restaurant.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJ1234567890",
        postal_code="C1234ABC",
        additional_info="Near the park",
        formatted_address="123 Main Street, Buenos Aires, Argentina",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Admin updates restaurant
    response = await client.put(
        f"/api/v1/admin/restaurants/{restaurant.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "title": "New Title",
            "description": "New Description",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "New Title"
    assert data["description"] == "New Description"


@pytest.mark.asyncio
async def test_admin_owner_endpoint_requires_admin_role(client: AsyncClient, db_session: AsyncSession):
    """Test that admin owner endpoints require admin role."""
    # Create owner
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create access token for owner (not admin)
    owner_token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    # Owner tries to use admin endpoint (should fail)
    response = await client.post(
        f"/api/v1/admin/owners/{owner.id}/restaurants",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={
            "title": "Test Restaurant",
            "description": "A great restaurant",
            "capacity": 50,
            "contact_email": "test@restaurant.com",
            "country": "Argentina",
            "locality": "Buenos Aires",
            "place_id": "ChIJ1234567890",
            "postal_code": "C1234ABC",
            "additional_info": "Near the park",
            "formatted_address": "123 Main Street, Buenos Aires, Argentina",
            "latitude": -34.6037,
            "longitude": -58.3816,
        },
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_admin_owner_endpoint_validates_owner_exists(client: AsyncClient, db_session: AsyncSession):
    """Test that admin endpoints validate owner_id exists."""
    # Create admin
    admin = Admin(
        username="testadmin",
        hashed_password=hash_password("adminpass"),
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)

    # Create access token for admin
    admin_token = create_access_token(sub=str(admin.id), role=ROLES.ADMIN)

    # Try to access non-existent owner
    response = await client.post(
        "/api/v1/admin/owners/99999/restaurants",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "title": "Test Restaurant",
            "description": "A great restaurant",
            "capacity": 50,
            "contact_email": "test@restaurant.com",
            "country": "Argentina",
            "locality": "Buenos Aires",
            "place_id": "ChIJ1234567890",
            "postal_code": "C1234ABC",
            "additional_info": "Near the park",
            "formatted_address": "123 Main Street, Buenos Aires, Argentina",
            "latitude": -34.6037,
            "longitude": -58.3816,
        },
    )

    assert response.status_code == 404
    assert "Dueño con id 99999 no encontrado" in response.json()["detail"]
