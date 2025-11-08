"""Tests for restaurant opening hours management."""

from datetime import time

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours


@pytest_asyncio.fixture
async def owner_with_restaurant(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a restaurant and return auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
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
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "restaurant": restaurant, "token": token}


@pytest.mark.asyncio
async def test_create_restaurant_opening_hours_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test creating opening hours for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    hours_data = {
        "establishment_id": restaurant.id,
        "monday_open_hour": "09:00:00",
        "monday_close_hour": "18:00:00",
        "tuesday_open_hour": "09:00:00",
        "tuesday_close_hour": "18:00:00",
        "wednesday_open_hour": "09:00:00",
        "wednesday_close_hour": "18:00:00",
        "thursday_open_hour": "09:00:00",
        "thursday_close_hour": "18:00:00",
        "friday_open_hour": "09:00:00",
        "friday_close_hour": "22:00:00",
        "saturday_open_hour": "10:00:00",
        "saturday_close_hour": "23:00:00",
        "sunday_open_hour": "10:00:00",
        "sunday_close_hour": "20:00:00",
    }
    
    response = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["establishment_id"] == restaurant.id
    assert data["monday_open_hour"] == "09:00:00"
    assert data["friday_close_hour"] == "22:00:00"


@pytest.mark.asyncio
async def test_create_restaurant_opening_hours_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating opening hours without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    hours_data = {
        "establishment_id": restaurant.id,
        "monday_open_hour": "09:00:00",
        "monday_close_hour": "18:00:00",
    }
    
    response = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_create_restaurant_opening_hours_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating opening hours for another owner's restaurant fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    
    # Create access token for other owner
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    
    hours_data = {
        "establishment_id": restaurant.id,
        "monday_open_hour": "09:00:00",
        "monday_close_hour": "18:00:00",
    }
    
    response = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_opening_hours(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting opening hours for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    
    # Create opening hours
    hours = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
        friday_open_hour=time(9, 0),
        friday_close_hour=time(22, 0),
    )
    db_session.add(hours)
    await db_session.commit()
    
    # Get opening hours
    response = await client.get(
        f"/api/v1/restaurant-opening-hours/{restaurant.id}"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["establishment_id"] == restaurant.id
    assert data["monday_open_hour"] == "09:00:00"
    assert data["friday_close_hour"] == "22:00:00"


@pytest.mark.asyncio
async def test_update_restaurant_opening_hours_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test updating opening hours for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Create opening hours
    hours = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(hours)
    await db_session.commit()
    
    # Update opening hours
    update_data = {
        "monday_open_hour": "08:00:00",
        "monday_close_hour": "20:00:00",
        "tuesday_open_hour": "08:00:00",
        "tuesday_close_hour": "20:00:00",
    }
    
    response = await client.put(
        f"/api/v1/restaurant-opening-hours/{restaurant.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["monday_open_hour"] == "08:00:00"
    assert data["monday_close_hour"] == "20:00:00"
    assert data["tuesday_open_hour"] == "08:00:00"


@pytest.mark.asyncio
async def test_update_restaurant_opening_hours_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that updating opening hours without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    # Create opening hours
    hours = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(hours)
    await db_session.commit()
    
    update_data = {"monday_open_hour": "08:00:00"}
    
    response = await client.put(
        f"/api/v1/restaurant-opening-hours/{restaurant.id}",
        json=update_data,
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_update_restaurant_opening_hours_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that updating another owner's opening hours fails."""
    restaurant = owner_with_restaurant["restaurant"]
    
    # Create opening hours
    hours = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(hours)
    await db_session.commit()
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    
    # Create access token for other owner
    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)
    
    update_data = {"monday_open_hour": "08:00:00"}
    
    response = await client.put(
        f"/api/v1/restaurant-opening-hours/{restaurant.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_duplicate_opening_hours_fails(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating duplicate opening hours fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    hours_data = {
        "establishment_id": restaurant.id,
        "monday_open_hour": "09:00:00",
        "monday_close_hour": "18:00:00",
    }
    
    # Create first time
    response1 = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201
    
    # Try to create again
    response2 = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 409


@pytest.mark.asyncio
async def test_opening_hours_validation_close_after_open(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that close hour must be after open hour."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]
    
    # Try to create with close hour before open hour
    hours_data = {
        "establishment_id": restaurant.id,
        "monday_open_hour": "18:00:00",
        "monday_close_hour": "09:00:00",  # Before open hour
    }
    
    response = await client.post(
        "/api/v1/restaurant-opening-hours",
        json=hours_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 422
