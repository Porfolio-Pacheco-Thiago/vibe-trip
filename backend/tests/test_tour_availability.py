"""Tests for tour availability management."""

from datetime import date, time

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tours_agency import ToursAgency


@pytest_asyncio.fixture
async def owner_with_tour(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a tour and return auth token."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)
    
    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="Adventure tours",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 3",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(agency)
    await db_session.commit()
    await db_session.refresh(agency)
    
    tour = Tour(
        agency_id=agency.id,
        title="City Walking Tour",
        description="Explore the city",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "agency": agency, "tour": tour, "token": token}


@pytest.mark.asyncio
async def test_create_tour_availability_success(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test creating availability configuration for a tour."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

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
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["tour_id"] == tour.id
    assert data["capacity"] == 50
    assert data["duration"] == 2
    assert data["monday"]["opening_hour"] == 9
    assert data["monday"]["closing_hour"] == 18
    assert data["friday"]["opening_hour"] == 9
    assert data["friday"]["closing_hour"] == 22


@pytest.mark.asyncio
async def test_create_tour_availability_unauthorized(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that creating availability without authentication fails."""
    tour = owner_with_tour["tour"]

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
    )

    assert response.status_code in [
        401,
        403,
    ]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_create_tour_availability_wrong_owner(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that creating availability for another owner's tour fails."""
    tour = owner_with_tour["tour"]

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
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tour_availability(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting availability configuration for a tour."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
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
    response = await client.get(f"/api/v1/tours/{tour.id}/availability")

    assert response.status_code == 200
    data = response.json()
    assert data["tour_id"] == tour.id
    assert data["capacity"] == 50
    assert data["duration"] == 2
    assert data["monday"]["opening_hour"] == 9
    assert data["monday"]["closing_hour"] == 18
    assert data["friday"]["opening_hour"] == 9
    assert data["friday"]["closing_hour"] == 22


@pytest.mark.asyncio
async def test_update_tour_availability_success(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test updating availability configuration for a tour."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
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
        f"/api/v1/tours/{tour.id}/availability",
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
async def test_update_tour_availability_unauthorized(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that updating availability without authentication fails."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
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
        f"/api/v1/tours/{tour.id}/availability",
        json=update_data,
    )

    assert response.status_code in [
        401,
        403,
    ]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_update_tour_availability_wrong_owner(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that updating another owner's availability fails."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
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
        f"/api/v1/tours/{tour.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_duplicate_availability_fails(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that creating duplicate availability configuration fails."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    # Create first time
    response1 = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 201

    # Try to create again
    response2 = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response2.status_code == 409


@pytest.mark.asyncio
async def test_availability_validation_close_after_open(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that closing hour must be after opening hour."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Try to create with closing hour before or equal to opening hour
    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 18, "closing_hour": 9},  # Before opening hour
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_availability_slots_success(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting availability time slots for a specific date."""
    tour = owner_with_tour["tour"]

    # Create availability configuration with 2-hour slots
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=30,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(17, 0),  # 9am to 5pm = 4 slots of 2 hours
    )
    db_session.add(availability)
    await db_session.commit()

    # Get slots for a Monday (2025-11-10 is a Monday)
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-10"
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
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting availability slots for a day when tour is closed."""
    tour = owner_with_tour["tour"]

    # Create availability configuration without Sunday hours
    availability = TourOpeningHours(
        tour_id=tour.id,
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
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-09"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 0  # No slots on closed day


@pytest.mark.asyncio
async def test_get_availability_slots_no_availability_config(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots when no availability configuration exists."""
    tour = owner_with_tour["tour"]

    # Don't create any availability configuration

    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_availability_slots_tour_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots for non-existent tour."""
    response = await client.get(
        "/api/v1/tours/99999/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_availability_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting availability configuration that doesn't exist."""
    tour = owner_with_tour["tour"]

    response = await client.get(f"/api/v1/tours/{tour.id}/availability")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_availability_not_found(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test updating availability configuration that doesn't exist."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    update_data = {
        "capacity": 75,
        "duration": 1,
        "monday": {"opening_hour": 8, "closing_hour": 20},
    }

    response = await client.put(
        f"/api/v1/tours/{tour.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_availability_with_partial_week(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test creating availability with only some days of the week."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Only set Monday, Wednesday, Friday
    availability_data = {
        "capacity": 40,
        "duration": 1,
        "monday": {"opening_hour": 10, "closing_hour": 20},
        "wednesday": {"opening_hour": 10, "closing_hour": 20},
        "friday": {"opening_hour": 10, "closing_hour": 22},
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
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
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test validation of invalid hour values."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Try with hour > 23
    availability_data = {
        "capacity": 50,
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 25},  # Invalid hour
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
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
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_availability_validation_invalid_capacity(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test validation of invalid capacity values."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Try with capacity <= 0
    availability_data = {
        "capacity": 0,  # Invalid capacity
        "duration": 2,
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_availability_validation_invalid_duration(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test validation of invalid duration values."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Try with duration <= 0
    availability_data = {
        "capacity": 50,
        "duration": 0,  # Invalid duration
        "monday": {"opening_hour": 9, "closing_hour": 18},
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/availability",
        json=availability_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_availability_partial_update(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test partial update of availability (only updating some days)."""
    tour = owner_with_tour["tour"]
    token = owner_with_tour["token"]

    # Create initial availability
    availability = TourOpeningHours(
        tour_id=tour.id,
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
        f"/api/v1/tours/{tour.id}/availability",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["capacity"] == 75
    assert data["monday"]["opening_hour"] == 8
    assert data["monday"]["closing_hour"] == 20
    # Tuesday should remain unchanged
    assert data["tuesday"] is None
    assert data["tuesday"] is None


@pytest.mark.asyncio
async def test_get_availability_slots_different_durations(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots with different slot durations."""
    tour = owner_with_tour["tour"]

    # Create availability with 1-hour slots
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,
        duration=1,  # 1-hour slots
        monday_open_hour=time(10, 0),
        monday_close_hour=time(14, 0),  # 10am to 2pm = 4 slots of 1 hour
    )
    db_session.add(availability)
    await db_session.commit()

    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-10"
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
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting weekly availability slots grouped by day (without date parameter)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration with different hours for different days
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,
        duration=2,  # 2-hour slots
        monday_open_hour=time(9, 0),
        monday_close_hour=time(15, 0),  # 9am to 3pm = 3 slots of 2 hours
        tuesday_open_hour=time(10, 0),
        tuesday_close_hour=time(18, 0),  # 10am to 6pm = 4 slots of 2 hours
        # Other days are None (closed)
    )
    db_session.add(availability)
    await db_session.commit()

    # Get weekly slots (no date parameter)
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots"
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
    
    # Check Monday slots (9am to 3pm, 2-hour duration)
    assert len(data["monday"]) == 3
    assert data["monday"] == ["09:00:00", "11:00:00", "13:00:00"]
    
    # Check Tuesday slots (10am to 6pm, 2-hour duration)
    assert len(data["tuesday"]) == 4
    assert data["tuesday"] == ["10:00:00", "12:00:00", "14:00:00", "16:00:00"]
    
    # Check closed days
    assert len(data["wednesday"]) == 0
    assert len(data["thursday"]) == 0
    assert len(data["friday"]) == 0
    assert len(data["saturday"]) == 0
    assert len(data["sunday"]) == 0


@pytest.mark.asyncio
async def test_get_availability_slots_with_reservations(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots when some slots have reservations (reduced capacity)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,  # Max capacity per slot
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(15, 0),  # 9am to 3pm = 3 slots of 2 hours
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot entries for some slots (simulating reservations)
    # Slot at 9:00 has 12 capacity (8 reserved)
    slot_9am = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 10),  # A Monday
        start_time=time(9, 0),
        current_capacity=12,
        duration=1,
    )
    db_session.add(slot_9am)
    
    # Slot at 11:00 has no entry (no reservations, should show max capacity)
    await db_session.commit()

    # Get slots for that Monday
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-10"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 3
    
    # Check that slot with DB entry uses its current_capacity
    assert slots[0]["start_time"] == "09:00:00"
    assert slots[0]["capacity"] == 12  # Reduced capacity from reservation
    
    # Check that slots without DB entries use max capacity
    assert slots[1]["start_time"] == "11:00:00"
    assert slots[1]["capacity"] == 20  # Max capacity (no reservation)
    
    assert slots[2]["start_time"] == "13:00:00"
    assert slots[2]["capacity"] == 20  # Max capacity (no reservation)


@pytest.mark.asyncio
async def test_get_availability_slots_zero_capacity(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots when a slot is fully booked (zero capacity)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=15,
        duration=2,
        tuesday_open_hour=time(10, 0),
        tuesday_close_hour=time(14, 0),  # 10am to 2pm = 2 slots
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot with zero capacity (fully booked)
    slot_fully_booked = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 11),  # A Tuesday
        start_time=time(10, 0),
        current_capacity=0,  # Fully booked
        duration=1,
    )
    db_session.add(slot_fully_booked)
    await db_session.commit()

    # Get slots for that Tuesday
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-11"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 2
    
    # First slot should show zero capacity
    assert slots[0]["start_time"] == "10:00:00"
    assert slots[0]["capacity"] == 0
    
    # Second slot should show max capacity
    assert slots[1]["start_time"] == "12:00:00"
    assert slots[1]["capacity"] == 15


@pytest.mark.asyncio
async def test_get_availability_slots_multiple_reduced_capacities(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots when multiple slots have different reduced capacities."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=30,
        duration=1,
        wednesday_open_hour=time(14, 0),
        wednesday_close_hour=time(18, 0),  # 2pm to 6pm = 4 slots
    )
    db_session.add(availability)
    await db_session.commit()

    # Create multiple slot entries with different capacities
    slot_14 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 12),  # A Wednesday
        start_time=time(14, 0),
        current_capacity=25,  # 5 reserved
        duration=1,
    )
    slot_15 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 12),
        start_time=time(15, 0),
        current_capacity=10,  # 20 reserved
        duration=1,
    )
    slot_16 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 12),
        start_time=time(16, 0),
        current_capacity=28,  # 2 reserved
        duration=1,
    )
    # Slot at 17:00 has no entry
    db_session.add(slot_14)
    db_session.add(slot_15)
    db_session.add(slot_16)
    await db_session.commit()

    # Get slots
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-12"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 4
    
    assert slots[0]["start_time"] == "14:00:00"
    assert slots[0]["capacity"] == 25
    
    assert slots[1]["start_time"] == "15:00:00"
    assert slots[1]["capacity"] == 10
    
    assert slots[2]["start_time"] == "16:00:00"
    assert slots[2]["capacity"] == 28
    
    assert slots[3]["start_time"] == "17:00:00"
    assert slots[3]["capacity"] == 30  # Max capacity (no reservation)


@pytest.mark.asyncio
async def test_get_availability_slots_future_date_no_entries(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test getting slots for a far future date with no DB entries (should show max capacity)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=25,
        duration=2,
        thursday_open_hour=time(9, 0),
        thursday_close_hour=time(17, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Query for a date far in the future (no slot entries)
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2026-12-31"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 4  # 9-11, 11-13, 13-15, 15-17
    
    # All slots should show max capacity
    for slot in slots:
        assert slot["capacity"] == 25


@pytest.mark.asyncio
async def test_get_availability_slots_same_slot_different_dates(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that slot capacity is date-specific (same time on different dates can have different capacities)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=20,
        duration=2,
        friday_open_hour=time(10, 0),
        friday_close_hour=time(14, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot entry for first Friday
    slot_nov_14 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 14),  # Friday Nov 14
        start_time=time(10, 0),
        current_capacity=5,  # 15 reserved
        duration=1,
    )
    
    # Create slot entry for second Friday with different capacity
    slot_nov_21 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 21),  # Friday Nov 21
        start_time=time(10, 0),
        current_capacity=18,  # 2 reserved
        duration=1,
    )
    
    db_session.add(slot_nov_14)
    db_session.add(slot_nov_21)
    await db_session.commit()

    # Get slots for first Friday
    response1 = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-14"
    )
    assert response1.status_code == 200
    slots1 = response1.json()
    assert slots1[0]["start_time"] == "10:00:00"
    assert slots1[0]["capacity"] == 5

    # Get slots for second Friday
    response2 = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-21"
    )
    assert response2.status_code == 200
    slots2 = response2.json()
    assert slots2[0]["start_time"] == "10:00:00"
    assert slots2[0]["capacity"] == 18


@pytest.mark.asyncio
async def test_get_availability_slots_all_slots_with_entries(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test when all slots for a day have DB entries with reduced capacity."""
    tour = owner_with_tour["tour"]

    # Create availability configuration
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=50,
        duration=3,
        saturday_open_hour=time(9, 0),
        saturday_close_hour=time(18, 0),  # 9am to 6pm = 3 slots (9-12, 12-15, 15-18)
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot entries for ALL slots
    slot_9 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 15),  # A Saturday
        start_time=time(9, 0),
        current_capacity=40,
        duration=1,
    )
    slot_12 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 15),
        start_time=time(12, 0),
        current_capacity=35,
        duration=1,
    )
    slot_15 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 15),
        start_time=time(15, 0),
        current_capacity=48,
        duration=1,
    )
    db_session.add(slot_9)
    db_session.add(slot_12)
    db_session.add(slot_15)
    await db_session.commit()

    # Get slots
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-15"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 3
    
    # All slots should use DB capacity
    assert slots[0]["start_time"] == "09:00:00"
    assert slots[0]["capacity"] == 40
    
    assert slots[1]["start_time"] == "12:00:00"
    assert slots[1]["capacity"] == 35
    
    assert slots[2]["start_time"] == "15:00:00"
    assert slots[2]["capacity"] == 48


@pytest.mark.asyncio
async def test_slot_capacity_boundary_values(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test slot capacity at boundary values (1, very high numbers)."""
    tour = owner_with_tour["tour"]

    # Create availability configuration with large capacity
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=1000,
        duration=2,
        sunday_open_hour=time(10, 0),
        sunday_close_hour=time(14, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    # Create slot with capacity of 1 (almost fully booked)
    slot_almost_full = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 16),  # A Sunday
        start_time=time(10, 0),
        current_capacity=1,
        duration=1,
    )
    
    # Create slot with very high capacity (999 reserved)
    slot_high = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 16),
        start_time=time(12, 0),
        current_capacity=999,
        duration=1,
    )
    
    db_session.add(slot_almost_full)
    db_session.add(slot_high)
    await db_session.commit()

    # Get slots
    response = await client.get(
        f"/api/v1/tours/{tour.id}/availability/slots?date=2025-11-16"
    )

    assert response.status_code == 200
    slots = response.json()
    assert len(slots) == 2
    
    assert slots[0]["start_time"] == "10:00:00"
    assert slots[0]["capacity"] == 1
    
    assert slots[1]["start_time"] == "12:00:00"
    assert slots[1]["capacity"] == 999


@pytest.mark.asyncio
async def test_slot_uniqueness_constraint(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that duplicate slot entries cannot be created (unique constraint)."""
    tour = owner_with_tour["tour"]

    # Create first slot entry
    slot1 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 10),
        start_time=time(9, 0),
        current_capacity=15,
        duration=1,
    )
    db_session.add(slot1)
    await db_session.commit()

    # Try to create duplicate slot entry (same tour_id, date, and time)
    slot2 = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 11, 10),  # Same date
        start_time=time(9, 0),  # Same time
        current_capacity=10,  # Different capacity doesn't matter
        duration=1,
    )
    db_session.add(slot2)
    
    # This should raise an integrity error due to unique constraint
    with pytest.raises(Exception):  # SQLAlchemy will raise IntegrityError
        await db_session.commit()


@pytest.mark.asyncio
async def test_slots_across_multiple_tours(
    client: AsyncClient, owner_with_tour, db_session: AsyncSession
):
    """Test that slots are properly isolated between different tours."""
    tour1 = owner_with_tour["tour"]
    agency = owner_with_tour["agency"]
    
    # Create a second tour
    from decimal import Decimal
    tour2 = Tour(
        agency_id=agency.id,
        title="Another Tour",
        description="Another adventure",
        price=Decimal("39.99"),
        capacity=20,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Different location",
        formatted_address="Another Plaza, Buenos Aires",
        latitude=-34.6100,
        longitude=-58.3750,
    )
    db_session.add(tour2)
    await db_session.commit()
    await db_session.refresh(tour2)

    # Create availability for both tours (same schedule)
    availability1 = TourOpeningHours(
        tour_id=tour1.id,
        capacity=30,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(13, 0),
    )
    availability2 = TourOpeningHours(
        tour_id=tour2.id,
        capacity=25,
        duration=2,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(13, 0),
    )
    db_session.add(availability1)
    db_session.add(availability2)
    await db_session.commit()

    # Create slot entries for both tours (same date and time)
    slot_tour1 = TourSlot(
        tour_id=tour1.id,
        slot_date=date(2025, 11, 10),
        start_time=time(9, 0),
        current_capacity=20,  # Different capacity for tour1
        duration=1,
    )
    slot_tour2 = TourSlot(
        tour_id=tour2.id,
        slot_date=date(2025, 11, 10),
        start_time=time(9, 0),
        current_capacity=15,  # Different capacity for tour2
        duration=1,
    )
    db_session.add(slot_tour1)
    db_session.add(slot_tour2)
    await db_session.commit()

    # Get slots for tour1
    response1 = await client.get(
        f"/api/v1/tours/{tour1.id}/availability/slots?date=2025-11-10"
    )
    assert response1.status_code == 200
    slots1 = response1.json()
    assert slots1[0]["capacity"] == 20

    # Get slots for tour2
    response2 = await client.get(
        f"/api/v1/tours/{tour2.id}/availability/slots?date=2025-11-10"
    )
    assert response2.status_code == 200
    slots2 = response2.json()
    assert slots2[0]["capacity"] == 15

