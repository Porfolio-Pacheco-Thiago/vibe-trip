"""Tests for tour reservation payment confirmation feature."""

from datetime import date, time
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.payment_method import PaymentMethod
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency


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

    return {"tour": tour, "slot": slot, "agency": agency}


@pytest.mark.asyncio
async def test_create_tour_reservation_with_card_payment(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test successfully creating a tour reservation with card payment."""
    tour = tour_with_slot["tour"]
    slot = tour_with_slot["slot"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "special_requests": "Need wheelchair access",
        "payment_method": "tarjeta",
        "card_number": "4111111111111111",
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["message"] == "Reserva confirmada exitosamente"
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 3000.0
    assert "reservation_id" in data

    # Verify slot capacity was updated
    await db_session.refresh(slot)
    assert slot.current_capacity == 7

    # Verify reservation was created with correct fields
    from sqlalchemy import select

    result = await db_session.execute(
        select(TourReservation).where(TourReservation.id == data["reservation_id"])
    )
    reservation = result.scalar_one()

    assert reservation.first_name == "John"
    assert reservation.last_name == "Doe"
    assert reservation.email == "john.doe@example.com"
    assert reservation.phone == "+1234567890"
    assert reservation.special_requests == "Need wheelchair access"
    assert reservation.payment_method == PaymentMethod.TARJETA
    assert reservation.payment_confirmed is True
    assert reservation.total_price == 3000.0


@pytest.mark.asyncio
async def test_create_tour_reservation_with_transferencia(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test creating a tour reservation with bank transfer."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 2,
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "jane.smith@example.com",
        "phone": "+9876543210",
        "payment_method": "transferencia",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 2000.0


@pytest.mark.asyncio
async def test_create_tour_reservation_with_mercadopago(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test creating a tour reservation with MercadoPago."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 5,
        "first_name": "Carlos",
        "last_name": "Rodriguez",
        "email": "carlos.r@example.com",
        "phone": "+5491112345678",
        "payment_method": "mercadopago",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 5000.0


@pytest.mark.asyncio
async def test_create_tour_reservation_with_invalid_card(
    client: AsyncClient, tourist_user, tour_with_slot
):
    """Test that invalid card details fail payment."""
    tour = tour_with_slot["tour"]
    token = tourist_user["token"]

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        "card_number": "123",  # Invalid - too short
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422  # Schema validation error


@pytest.mark.asyncio
async def test_tour_reservation_does_not_reduce_capacity_on_payment_failure(
    client: AsyncClient, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test that slot capacity is not reduced when payment fails."""
    tour = tour_with_slot["tour"]
    slot = tour_with_slot["slot"]
    token = tourist_user["token"]
    initial_capacity = slot.current_capacity

    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        "card_number": "abc",  # Invalid
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should fail validation before reaching payment
    assert response.status_code == 422

    # Verify slot capacity was NOT updated
    await db_session.refresh(slot)
    assert slot.current_capacity == initial_capacity


@pytest.mark.asyncio
async def test_get_tour_reservations_includes_payment_fields(
    client: AsyncClient, owner_user, tourist_user, tour_with_slot, db_session: AsyncSession
):
    """Test that getting tour reservations includes payment and booking fields."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]

    # Create a reservation directly in the database
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(10, 0),
        attendees=3,
        reservation_duration=1,
        first_name="John",
        last_name="Doe",
        email="john.doe@example.com",
        phone="+1234567890",
        special_requests="Vegetarian meal",
        payment_method=PaymentMethod.TARJETA,
        payment_confirmed=True,
        total_price=3000.0,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Get the reservations as the owner
    response = await client.get(
        f"/api/v1/tours/reservations/{tour.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1

    res = reservations[0]
    assert res["first_name"] == "John"
    assert res["last_name"] == "Doe"
    assert res["email"] == "john.doe@example.com"
    assert res["phone"] == "+1234567890"
    assert res["special_requests"] == "Vegetarian meal"
    assert res["payment_method"] == "tarjeta"
    assert res["payment_confirmed"] is True
    assert res["total_price"] == 3000.0
