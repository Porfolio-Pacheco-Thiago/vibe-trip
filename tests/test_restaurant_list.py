"""Tests for restaurant list endpoint with pagination."""

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant


@pytest_asyncio.fixture
async def owner(db_session: AsyncSession):
    """Create an owner for testing."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    return owner


@pytest_asyncio.fixture
async def restaurants(owner, db_session: AsyncSession):
    """Create multiple restaurants for testing pagination."""
    restaurants = []
    for i in range(25):
        restaurant = Restaurant(
            owner_id=owner.id,
            title=f"Restaurant {i+1}",
            description=f"Description for restaurant {i+1}",
            capacity=50,
            contact_email=f"restaurant{i+1}@example.com",
            country="Argentina",
            locality="Buenos Aires",
            place_id=f"place_{i+1}",
            postal_code="C1426",
            additional_info="Floor 2",
            formatted_address=f"Address {i+1}, Buenos Aires",
            latitude=-34.5956 + (i * 0.001),
            longitude=-58.3964 + (i * 0.001),
        )
        restaurants.append(restaurant)
    
    db_session.add_all(restaurants)
    await db_session.commit()
    return restaurants


@pytest.mark.asyncio
async def test_list_restaurants_default_pagination(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants with default pagination."""
    response = await client.get("/api/v1/restaurants/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 20  # Default limit
    assert data[0]["title"] == "Restaurant 1"


@pytest.mark.asyncio
async def test_list_restaurants_custom_limit(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants with custom limit."""
    response = await client.get("/api/v1/restaurants/?limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 10
    assert data[0]["title"] == "Restaurant 1"


@pytest.mark.asyncio
async def test_list_restaurants_with_skip(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants with skip parameter."""
    response = await client.get("/api/v1/restaurants/?skip=10&limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 10
    assert data[0]["title"] == "Restaurant 11"


@pytest.mark.asyncio
async def test_list_restaurants_last_page(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants on last page."""
    response = await client.get("/api/v1/restaurants/?skip=20&limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 5  # Only 5 remaining
    assert data[0]["title"] == "Restaurant 21"


@pytest.mark.asyncio
async def test_list_restaurants_empty(client: AsyncClient, db_session: AsyncSession):
    """Test listing restaurants when database is empty."""
    response = await client.get("/api/v1/restaurants/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_list_restaurants_skip_beyond_total(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants with skip beyond total count."""
    response = await client.get("/api/v1/restaurants/?skip=100")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_list_restaurants_max_limit(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test listing restaurants with maximum limit."""
    response = await client.get("/api/v1/restaurants/?limit=100")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 25  # Only 25 restaurants exist


@pytest.mark.asyncio
async def test_list_restaurants_limit_exceeds_max(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test that limit exceeding maximum is rejected."""
    response = await client.get("/api/v1/restaurants/?limit=101")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_restaurants_negative_skip(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test that negative skip is rejected."""
    response = await client.get("/api/v1/restaurants/?skip=-1")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_restaurants_negative_limit(
    client: AsyncClient, restaurants, db_session: AsyncSession
):
    """Test that negative or zero limit is rejected."""
    response = await client.get("/api/v1/restaurants/?limit=0")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_restaurants_returns_all_fields(
    client: AsyncClient, owner, db_session: AsyncSession
):
    """Test that all restaurant fields are returned."""
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Complete Restaurant",
        description="Full description",
        capacity=100,
        contact_email="complete@example.com",
        contact_phone="+54 11 1234-5678",
        website="https://restaurant.com",
        social_networks=["https://facebook.com/restaurant"],
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_123",
        postal_code="C1426",
        additional_info="Floor 5",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    
    response = await client.get("/api/v1/restaurants/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    
    restaurant_data = data[0]
    assert restaurant_data["id"] == restaurant.id
    assert restaurant_data["title"] == "Complete Restaurant"
    assert restaurant_data["description"] == "Full description"
    assert restaurant_data["capacity"] == 100
    assert restaurant_data["contact_email"] == "complete@example.com"
    assert restaurant_data["contact_phone"] == "+54 11 1234-5678"
    assert restaurant_data["website"] == "https://restaurant.com"
    assert restaurant_data["social_networks"] == ["https://facebook.com/restaurant"]
    assert restaurant_data["country"] == "Argentina"
    assert restaurant_data["locality"] == "Buenos Aires"
    assert restaurant_data["latitude"] == -34.6037
    assert restaurant_data["longitude"] == -58.3816
