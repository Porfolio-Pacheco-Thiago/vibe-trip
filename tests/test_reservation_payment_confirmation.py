"""Tests for reservation payment confirmation feature."""

from datetime import date, time

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.payment_method import PaymentMethod
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.tourist import Tourist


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
async def restaurant_with_slot(db_session: AsyncSession, owner_user):
    """Create a restaurant with an available slot."""
    owner = owner_user["owner"]

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place to eat",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Near the park",
        formatted_address="Av. Santa Fe 1234, Buenos Aires",
        latitude=-34.5975,
        longitude=-58.3817,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create opening hours configuration (required for reservations)
    opening_hours = RestaurantOpeningHours(
        restaurant_id=restaurant.id,
        capacity=50,
        duration=1,
        monday_open_hour=time(9, 0),
        monday_close_hour=time(22, 0),
        tuesday_open_hour=time(9, 0),
        tuesday_close_hour=time(22, 0),
        wednesday_open_hour=time(9, 0),
        wednesday_close_hour=time(22, 0),
        thursday_open_hour=time(9, 0),
        thursday_close_hour=time(22, 0),
        friday_open_hour=time(9, 0),
        friday_close_hour=time(22, 0),
        saturday_open_hour=time(9, 0),
        saturday_close_hour=time(22, 0),
        sunday_open_hour=time(9, 0),
        sunday_close_hour=time(22, 0),
    )
    db_session.add(opening_hours)
    await db_session.commit()

    # Create a slot with available capacity
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 12, 15),
        start_time=time(19, 0),
        current_capacity=20,
        duration=1,
    )
    db_session.add(slot)
    await db_session.commit()
    await db_session.refresh(slot)

    return {"restaurant": restaurant, "slot": slot}


@pytest.mark.asyncio
async def test_create_reservation_with_card_payment_success(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test successfully creating a reservation with card payment."""
    restaurant = restaurant_with_slot["restaurant"]
    slot = restaurant_with_slot["slot"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        # Booking information
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "special_requests": "Window seat please",
        # Payment information
        "payment_method": "tarjeta",
        "card_number": "4111111111111111",
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["message"] == "Reserva confirmada exitosamente"
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 4000.0  # 4 attendees * 1000 base price
    assert "reservation_id" in data

    # Verify slot capacity was updated
    await db_session.refresh(slot)
    assert slot.current_capacity == 16  # 20 - 4

    # Verify reservation was created with correct fields
    from sqlalchemy import select

    result = await db_session.execute(
        select(RestaurantReservation).where(RestaurantReservation.id == data["reservation_id"])
    )
    reservation = result.scalar_one()

    assert reservation.first_name == "John"
    assert reservation.last_name == "Doe"
    assert reservation.email == "john.doe@example.com"
    assert reservation.phone == "+1234567890"
    assert reservation.special_requests == "Window seat please"
    assert reservation.payment_method == PaymentMethod.TARJETA
    assert reservation.payment_confirmed is True
    assert reservation.total_price == 4000.0


@pytest.mark.asyncio
async def test_create_reservation_with_invalid_card_number(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test creating a reservation with invalid card number fails."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        "card_number": "123",  # Invalid card number (too short)
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422  # Schema validation error for card number too short
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_create_reservation_with_missing_card_fields(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test creating a reservation with missing card fields fails."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        # Missing card_number, card_name, expiry_date, cvv
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "tarjeta" in response.json()["detail"].lower() or "requeridos" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_create_reservation_with_transferencia(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test creating a reservation with bank transfer payment."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "jane.smith@example.com",
        "phone": "+9876543210",
        "payment_method": "transferencia",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 2000.0  # 2 attendees * 1000 base price


@pytest.mark.asyncio
async def test_create_reservation_with_efectivo(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test creating a reservation with cash payment."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 3,
        "first_name": "Bob",
        "last_name": "Johnson",
        "email": "bob.j@example.com",
        "phone": "+1122334455",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["payment_confirmed"] is True
    assert data["total_price"] == 3000.0  # 3 attendees * 1000 base price


@pytest.mark.asyncio
async def test_create_reservation_with_invalid_cvv(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test creating a reservation with invalid CVV fails."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        "card_number": "4111111111111111",
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "12",  # Invalid CVV (too short)
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422  # Schema validation error for CVV too short
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_reservation_does_not_reduce_capacity_on_payment_failure(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test that slot capacity is not reduced when payment fails."""
    restaurant = restaurant_with_slot["restaurant"]
    slot = restaurant_with_slot["slot"]
    token = tourist_user["token"]
    initial_capacity = slot.current_capacity

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "tarjeta",
        "card_number": "123",  # Invalid card number
        "card_name": "JOHN DOE",
        "expiry_date": "12/25",
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422  # Schema validation error for invalid card
    
    # Verify slot capacity was NOT updated
    await db_session.refresh(slot)
    assert slot.current_capacity == initial_capacity


@pytest.mark.asyncio
async def test_get_reservations_includes_payment_fields(
    client: AsyncClient, owner_user, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test that getting reservations includes payment and booking fields."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]

    # Create a reservation directly in the database
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        attendees=4,
        reservation_duration=1,
        first_name="John",
        last_name="Doe",
        email="john.doe@example.com",
        phone="+1234567890",
        special_requests="Window seat",
        payment_method=PaymentMethod.TARJETA,
        payment_confirmed=True,
        total_price=4000.0,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Get the reservations as the owner
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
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
    assert res["special_requests"] == "Window seat"
    assert res["payment_method"] == "tarjeta"
    assert res["payment_confirmed"] is True
    assert res["total_price"] == 4000.0
