"""Tests for restaurant POST/PUT endpoints."""

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant


@pytest_asyncio.fixture
async def owner_with_token(client: AsyncClient, db_session: AsyncSession):
    """Create an owner and return owner object with auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "token": token}


@pytest.mark.asyncio
async def test_create_restaurant_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test creating a restaurant with valid data."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
    restaurant_data = {
        "owner_id": owner.id,
        "title": "Test Restaurant",
        "description": "A great place to eat",
        "capacity": 50,
        "contact_email": "restaurant@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 2",
        "formatted_address": "Av. Santa Fe 1860, Buenos Aires",
        "latitude": -34.5956,
        "longitude": -58.3964,
        "contact_phone": "+54 11 1234-5678",
        "website": "https://restaurant.com",
        "social_networks": ["https://facebook.com/restaurant"]
    }
    
    response = await client.post(
        "/api/v1/restaurants/",
        json=restaurant_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Restaurant"
    assert data["description"] == "A great place to eat"
    assert data["capacity"] == 50
    assert data["owner_id"] == owner.id
    assert data["latitude"] == -34.5956
    assert data["longitude"] == -58.3964


@pytest.mark.asyncio
async def test_create_restaurant_unauthorized(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a restaurant without authentication fails."""
    owner = owner_with_token["owner"]
    
    restaurant_data = {
        "owner_id": owner.id,
        "title": "Test Restaurant",
        "description": "A great place to eat",
        "capacity": 50,
        "contact_email": "restaurant@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 2",
        "formatted_address": "Av. Santa Fe 1860, Buenos Aires",
        "latitude": -34.5956,
        "longitude": -58.3964,
    }
    
    response = await client.post("/api/v1/restaurants/", json=restaurant_data)
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_create_restaurant_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a restaurant for another owner fails."""
    token = owner_with_token["token"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    restaurant_data = {
        "owner_id": other_owner.id,  # Different owner
        "title": "Test Restaurant",
        "description": "A great place to eat",
        "capacity": 50,
        "contact_email": "restaurant@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 2",
        "formatted_address": "Av. Santa Fe 1860, Buenos Aires",
        "latitude": -34.5956,
        "longitude": -58.3964,
    }
    
    response = await client.post(
        "/api/v1/restaurants/",
        json=restaurant_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting a restaurant by ID."""
    owner = owner_with_token["owner"]
    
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
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == restaurant.id
    assert data["title"] == "Test Restaurant"
    assert data["owner_id"] == owner.id


@pytest.mark.asyncio
async def test_get_restaurant_not_found(client: AsyncClient):
    """Test getting a non-existent restaurant."""
    response = await client.get("/api/v1/restaurants/99999")
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_restaurant_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test updating restaurant basic attributes."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Original Title",
        description="Original description",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    update_data = {
        "title": "Updated Title",
        "description": "Updated description",
        "capacity": 100,
        "contact_phone": "+54 11 9999-9999",
    }
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Updated Title"
    assert data["description"] == "Updated description"
    assert data["capacity"] == 100
    assert data["contact_phone"] == "+54 11 9999-9999"


@pytest.mark.asyncio
async def test_update_restaurant_unauthorized(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that updating a restaurant without authentication fails."""
    owner = owner_with_token["owner"]
    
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
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    update_data = {"title": "Updated Title"}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}",
        json=update_data
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_update_restaurant_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that updating another owner's restaurant fails."""
    token = owner_with_token["token"]
    
    # Create another owner and their restaurant
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    restaurant = Restaurant(
        owner_id=other_owner.id,
        title="Other's Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    update_data = {"title": "Hacked Title"}
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_restaurant_location(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test updating restaurant location."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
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
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    location_data = {
        "country": "Chile",
        "locality": "Santiago",
        "place_id": "NewPlaceID",
        "postal_code": "8320000",
        "latitude": -33.4489,
        "longitude": -70.6693,
        "formatted_address": "Nueva Dirección, Santiago",
        "additional_info": "Piso 3",
    }
    
    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "Chile"
    assert data["locality"] == "Santiago"
    assert data["latitude"] == -33.4489
    assert data["longitude"] == -70.6693


@pytest.mark.asyncio
async def test_get_owner_restaurants(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting all restaurants for an owner."""
    owner = owner_with_token["owner"]
    
    # Create multiple restaurants
    restaurant1 = Restaurant(
        owner_id=owner.id,
        title="Restaurant 1",
        description="First restaurant",
        capacity=50,
        contact_email="restaurant1@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="Place1",
        postal_code="C1426",
        additional_info="Floor 1",
        formatted_address="Address 1",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    restaurant2 = Restaurant(
        owner_id=owner.id,
        title="Restaurant 2",
        description="Second restaurant",
        capacity=30,
        contact_email="restaurant2@example.com",
        country="Argentina",
        locality="Córdoba",
        place_id="Place2",
        postal_code="X5000",
        additional_info="Floor 2",
        formatted_address="Address 2",
        latitude=-31.4201,
        longitude=-64.1888,
    )
    db_session.add_all([restaurant1, restaurant2])
    await db_session.commit()
    
    # Get all restaurants for the owner
    response = await client.get(f"/api/v1/restaurants/owner/{owner.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [r["title"] for r in data]
    assert "Restaurant 1" in titles
    assert "Restaurant 2" in titles


@pytest.mark.asyncio
async def test_get_owner_restaurants_empty(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting restaurants for an owner with no restaurants."""
    owner = owner_with_token["owner"]
    
    response = await client.get(f"/api/v1/restaurants/owner/{owner.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0
