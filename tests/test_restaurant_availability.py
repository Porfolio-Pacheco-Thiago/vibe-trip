"""Tests for restaurant availability management."""

from datetime import date, time

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_slot import RestaurantSlot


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
async def test_create_restaurant_availability_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test creating availability configuration for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
        "tuesday": {"opening_hour": 9, "closing_hour": 18},
        "wednesday": {"opening_hour": 9, "closing_hour": 18},
        "thursday": {"opening_hour": 9, "closing_hour": 18},
        "friday": {"opening_hour": 9, "closing_hour": 22},
        "saturday": {"opening_hour": 10, "closing_hour": 23},
        "sunday": {"opening_hour": 10, "closing_hour": 20},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["restaurant_id"] == restaurant.id
    assert data["capacity"] == 50
    assert data["duration"] == 2
    assert data["monday"]["opening_hour"] == 9
    assert data["monday"]["closing_hour"] == 18
    assert data["friday"]["opening_hour"] == 9
    assert data["friday"]["closing_hour"] == 22


@pytest.mark.asyncio
async def test_create_restaurant_availability_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating availability without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
    )

    assert response.status_code in [
        401,
        403,
    ]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_create_restaurant_availability_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating availability for another owner's restaurant fails."""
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

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_availability(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting availability configuration for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
        friday_open_hour=time(9, 0),
        friday_close_hour=time(22, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Get availability
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/availability")

    assert response.status_code == 200
    data = response.json()
    assert data["restaurant_id"] == restaurant.id
    assert data["capacity"] == 50
    assert data["duration"] == 2
    assert data["monday"]["opening_hour"] == 9
    assert data["monday"]["closing_hour"] == 18
    assert data["friday"]["opening_hour"] == 9
    assert data["friday"]["closing_hour"] == 22


@pytest.mark.asyncio
async def test_update_restaurant_availability_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test updating availability configuration for a restaurant."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Create availability configuration
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Update availability
    update_data = {
        "capacity": 75,
        "duration": 1,
        "monday": {"opening_hour": 8, "closing_hour": 20},
        "tuesday": {"opening_hour": 8, "closing_hour": 20},
    }

    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["capacity"] == 75
    assert data["duration"] == 1
    assert data["monday"]["opening_hour"] == 8
    assert data["monday"]["closing_hour"] == 20
    assert data["tuesday"]["opening_hour"] == 8
    assert data["tuesday"]["closing_hour"] == 20


@pytest.mark.asyncio
async def test_update_restaurant_availability_unauthorized(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that updating availability without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    update_data = {
        "capacity": 75,
        "duration": 1,
        "monday": {"opening_hour": 8, "closing_hour": 20},
    }

    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=update_data,
    )

    assert response.status_code in [
        401,
        403,
    ]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_update_restaurant_availability_wrong_owner(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that updating another owner's availability fails."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
    )
    db_session.add(availability)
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

    update_data = {
        "capacity": 75,
        "duration": 1,
        "monday": {"opening_hour": 8, "closing_hour": 20},
    }

    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_duplicate_availability_fails(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that creating duplicate availability configuration fails."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    # Create first time
    response1 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201

    # Try to create again
    response2 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 409


@pytest.mark.asyncio
async def test_availability_validation_close_after_open(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test that closing hour must be after opening hour."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Try to create with closing hour before or equal to opening hour
    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 18, "closing_hour": 9},  # Before opening hour
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_availability_slots_success(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting availability time slots for a specific date."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration with 2-hour slots
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=30,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(17, 0),  # 9am to 5pm = 4 slots of 2 hours
    )
    db_session.add(availability)
    await db_session.commit()

    # Get slots for a Monday (2025-11-10 is a Monday)
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 4  # 9-11, 11-13, 13-15, 15-17
    assert slots[0]["start_time"] == "09:00:00"
    assert slots[0]["capacity"] == 30
    assert slots[1]["start_time"] == "11:00:00"
    assert slots[2]["start_time"] == "13:00:00"
    assert slots[3]["start_time"] == "15:00:00"


@pytest.mark.asyncio
async def test_get_availability_slots_closed_day(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting availability slots for a day when restaurant is closed."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration without Sunday hours
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=30,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(17, 0),
        # Sunday is None (closed)
    )
    db_session.add(availability)
    await db_session.commit()

    # Get slots for a Sunday (2025-11-09 is a Sunday)
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots?date=2025-11-09"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 0  # No slots on closed day


@pytest.mark.asyncio
async def test_get_availability_slots_no_availability_config(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting slots when no availability configuration exists."""
    restaurant = owner_with_restaurant["restaurant"]

    # Don't create any availability configuration

    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_availability_slots_restaurant_not_found(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting slots for non-existent restaurant."""
    response = await client.get(
        "/api/v1/restaurants/99999/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_availability_not_found(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting availability configuration that doesn't exist."""
    restaurant = owner_with_restaurant["restaurant"]

    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/availability")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_availability_not_found(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test updating availability configuration that doesn't exist."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    update_data = {
        "capacity": 75,
        "duration": 1,
        "monday": {"opening_hour": 8, "closing_hour": 20},
    }

    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_availability_with_partial_week(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test creating availability with only some days of the week."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Only set Monday, Wednesday, Friday
    availability_data = {
        "capacity": 40,
        "duration": 1,
        "monday": {"opening_hour": 10, "closing_hour": 20},
        "wednesday": {"opening_hour": 10, "closing_hour": 20},
        "friday": {"opening_hour": 10, "closing_hour": 22},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["monday"] is not None
    assert data["wednesday"] is not None
    assert data["friday"] is not None
    assert data["tuesday"] is None
    assert data["thursday"] is None
    assert data["saturday"] is None
    assert data["sunday"] is None


@pytest.mark.asyncio
async def test_availability_validation_invalid_hours(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test validation of invalid hour values."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Try with hour > 23
    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 25},  # Invalid hour
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    # Try with negative hour
    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": -1, "closing_hour": 18},  # Invalid hour
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_availability_validation_invalid_capacity(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test validation of invalid capacity values."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Try with capacity <= 0
    availability_data = {
        "capacity": 0,  # Invalid capacity
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_availability_validation_invalid_duration(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test validation of invalid duration values."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Try with duration <= 0
    availability_data = {
        "capacity": 50,
        "duration": 0,  # Invalid duration
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_availability_partial_update(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test partial update of availability (only updating some days)."""
    restaurant = owner_with_restaurant["restaurant"]
    token = owner_with_restaurant["token"]

    # Create initial availability
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(18, 0),
        tuesday_open_hour=time(9, 0),
        tuesday_close_hour=time(18, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Update only Monday and capacity
    update_data = {
        "capacity": 75,
        "duration": 2,
        "monday": {"opening_hour": 8, "closing_hour": 20},
        # Don't update Tuesday
    }

    response = await client.put(
        f"/api/v1/restaurants/{restaurant.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["capacity"] == 75
    assert data["monday"]["opening_hour"] == 8
    assert data["monday"]["closing_hour"] == 20
    # Tuesday should remain unchanged
    assert data["tuesday"]["opening_hour"] == 9
    assert data["tuesday"]["closing_hour"] == 18


@pytest.mark.asyncio
async def test_get_availability_slots_different_durations(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting slots with different slot durations."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability with 1-hour slots
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=20,
        duration=1,  # 1-hour slots
        monday_open_hour=time(10, 0),
        monday_close_hour=time(14, 0),  # 10am to 2pm = 4 slots of 1 hour
    )
    db_session.add(availability)
    await db_session.commit()

    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 4  # 10-11, 11-12, 12-13, 13-14
    assert slots[0]["start_time"] == "10:00:00"
    assert slots[1]["start_time"] == "11:00:00"
    assert slots[2]["start_time"] == "12:00:00"
    assert slots[3]["start_time"] == "13:00:00"


@pytest.mark.asyncio
async def test_get_weekly_availability_slots(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting weekly availability slots grouped by day (without date parameter)."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration with different hours for different days
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=30,
        duration=1,  # 1-hour slots
        monday_open_hour=time(9, 0),
        monday_close_hour=time(12, 0),  # 9am to 12pm = 3 slots
        tuesday_open_hour=time(10, 0),
        tuesday_close_hour=time(14, 0),  # 10am to 2pm = 4 slots
        wednesday_open_hour=time(9, 0),
        wednesday_close_hour=time(18, 0),  # 9am to 6pm = 9 slots
        # Thursday, Friday, Saturday, Sunday are None (closed)
    )
    db_session.add(availability)
    await db_session.commit()

    # Get weekly slots (no date parameter)
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots"
    )

    assert response.status_code == 200
    data = response.json()
    
    # Check structure - should have all days
    assert "monday" in data
    assert "tuesday" in data
    assert "wednesday" in data
    assert "thursday" in data
    assert "friday" in data
    assert "saturday" in data
    assert "sunday" in data
    
    # Check Monday slots (9am to 12pm, 1-hour duration)
    assert len(data["monday"]) == 3
    assert data["monday"] == ["09:00:00", "10:00:00", "11:00:00"]
    
    # Check Tuesday slots (10am to 2pm, 1-hour duration)
    assert len(data["tuesday"]) == 4
    assert data["tuesday"] == ["10:00:00", "11:00:00", "12:00:00", "13:00:00"]
    
    # Check Wednesday slots (9am to 6pm, 1-hour duration)
    assert len(data["wednesday"]) == 9
    assert data["wednesday"][0] == "09:00:00"
    assert data["wednesday"][-1] == "17:00:00"
    
    # Check closed days (Thursday through Sunday)
    assert len(data["thursday"]) == 0
    assert len(data["friday"]) == 0
    assert len(data["saturday"]) == 0
    assert len(data["sunday"]) == 0


@pytest.mark.asyncio
async def test_get_availability_slots_with_reservations(
    client: AsyncClient, owner_with_restaurant, db_session: AsyncSession
):
    """Test getting slots when some slots have reservations (reduced capacity)."""
    restaurant = owner_with_restaurant["restaurant"]

    # Create availability configuration
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,  # Max capacity per slot
        duration=1,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(12, 0),  # 9am to 12pm = 3 slots
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot entries for some slots (simulating reservations)
    # Slot at 9:00 has 30 capacity (20 reserved)
    slot_9am = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 11, 10),  # A Monday
        start_time=time(9, 0),
        current_capacity=30,
    )
    db_session.add(slot_9am)
    
    # Slot at 10:00 has 45 capacity (5 reserved)
    slot_10am = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 11, 10),
        start_time=time(10, 0),
        current_capacity=45,
    )
    db_session.add(slot_10am)
    
    # Slot at 11:00 has no entry (no reservations, should show max capacity)
    await db_session.commit()

    # Get slots for that Monday
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 3
    
    # Check that slots with DB entries use their current_capacity
    assert slots[0]["start_time"] == "09:00:00"
    assert slots[0]["capacity"] == 30  # Reduced capacity from reservation
    
    assert slots[1]["start_time"] == "10:00:00"
    assert slots[1]["capacity"] == 45  # Reduced capacity from reservation
    
    # Check that slot without DB entry uses max capacity
    assert slots[2]["start_time"] == "11:00:00"
    assert slots[2]["capacity"] == 50  # Max capacity (no reservation)
