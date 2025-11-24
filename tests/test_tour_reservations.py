"""Tests for tour reservation management."""

from datetime import date, time
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency
from tests.conftest import generate_test_verification_code


@pytest_asyncio.fixture
async def tourist_user(db_session: AsyncSession):
    """Create a verified tourist user."""
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
    return {"tourist": tourist, "token": token}


@pytest_asyncio.fixture
async def owner_user(db_session: AsyncSession):
    """Create a verified owner user."""
    owner = Owner(
        email="owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    return {"owner": owner, "token": token}


@pytest_asyncio.fixture
async def tour_with_slot(db_session: AsyncSession, owner_user):
    """Create a tour with an available slot."""
    owner = owner_user["owner"]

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

    # Create availability configuration (Monday-Friday 10:00-18:00)
    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=15,
        duration=1,
        monday_open_hour=time(10, 0),
        monday_close_hour=time(18, 0),
        tuesday_open_hour=time(10, 0),
        tuesday_close_hour=time(18, 0),
        wednesday_open_hour=time(10, 0),
        wednesday_close_hour=time(18, 0),
        thursday_open_hour=time(10, 0),
        thursday_close_hour=time(18, 0),
        friday_open_hour=time(10, 0),
        friday_close_hour=time(18, 0),
        # Saturday and Sunday are None (closed)
    )
    db_session.add(availability)
    await db_session.commit()
    await db_session.refresh(availability)

    # Create a slot with available capacity
    slot = TourSlot(
        tour_id=tour.id,
        slot_date=date(2025, 12, 15),
        start_time=time(10, 0),
        current_capacity=10,
        duration=1,
    )
    db_session.add(slot)
    await db_session.commit()
    await db_session.refresh(slot)

    return {"tour": tour, "slot": slot, "agency": agency, "availability": availability}


@pytest.mark.asyncio
async def test_create_tour_reservation_success(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test successfully creating a tour reservation as a tourist."""
    tour = tour_with_slot["tour"]
    slot = tour_with_slot["slot"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        # Booking information
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        # Payment information
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    assert response.json()["message"] == "Reserva creada exitosamente"

    # Verify slot capacity was updated
    await db_session.refresh(slot)
    assert slot.current_capacity == 7  # 10 - 3


@pytest.mark.asyncio
async def test_create_tour_reservation_without_token(
    client: AsyncClient, tour_with_slot
):
    """Test creating a tour reservation without authentication fails."""
    tour = tour_with_slot["tour"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_tour_reservation_as_owner_fails(
    client: AsyncClient, owner_user, tour_with_slot
):
    """Test creating a tour reservation as an owner fails."""
    tour = tour_with_slot["tour"]
    token = owner_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "tourist" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_create_tour_reservation_slot_not_found(
    client: AsyncClient, tourist_user, tour_with_slot
):
    """Test creating a reservation for a tour on a closed day fails."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-20",  # Saturday - tour is closed on weekends
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "not available" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_create_tour_reservation_insufficient_capacity(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test creating a reservation with insufficient capacity fails."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 15,  # More than available capacity (10)
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "capacity" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_multiple_tour_reservations_update_capacity(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test multiple reservations correctly update slot capacity."""
    tour = tour_with_slot["tour"]
    slot = tour_with_slot["slot"]
    token = tourist_user["token"]

    # First reservation
    reservation_data_1 = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
    }

    response1 = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data_1,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response1.status_code == 201
    await db_session.refresh(slot)
    assert slot.current_capacity == 7  # 10 - 3

    # Second reservation
    reservation_data_2 = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 4,
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "jane.smith@example.com",
        "phone": "+9876543210",
    }

    response2 = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data_2,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response2.status_code == 201
    await db_session.refresh(slot)
    assert slot.current_capacity == 3  # 7 - 4


@pytest.mark.asyncio
async def test_get_tour_reservations_success(
    client: AsyncClient, owner_user, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test that an owner can successfully get reservations for their tour."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]

    # Create a reservation first
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(10, 0),
        attendees=3,
        reservation_duration=1,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Now get the reservations as the owner
    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["tourist_id"] == tourist.id
    assert reservations[0]["tour_id"] == tour.id
    assert reservations[0]["attendees"] == 3


@pytest.mark.asyncio
async def test_get_tour_reservations_without_token(
    client: AsyncClient, tour_with_slot
):
    """Test that getting tour reservations without authentication fails."""
    tour = tour_with_slot["tour"]

    response = await client.get(f"/api/v1/tours/reservations/{tour.id}")

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tour_reservations_as_tourist_fails(
    client: AsyncClient, tourist_user, tour_with_slot
):
    """Test that a tourist cannot get tour reservations."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tour_reservations_wrong_owner(
    client: AsyncClient, db_session: AsyncSession, tour_with_slot
):
    """Test that an owner cannot get reservations for someone else's tour."""
    tour = tour_with_slot["tour"]

    # Create a different owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)

    other_token = create_access_token(sub=str(other_owner.id), role=ROLES.OWNER)

    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tour_reservations_not_found(
    client: AsyncClient, owner_user
):
    """Test getting reservations for a non-existent tour."""
    token = owner_user["token"]

    response = await client.get(
        "/api/v1/tours/reservations/99999",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_tour_reservations_no_reservations(
    client: AsyncClient, owner_user, tour_with_slot
):
    """Test getting reservations when there are none."""
    tour = tour_with_slot["tour"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
