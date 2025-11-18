"""Tests for restaurant reservation management."""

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
async def test_create_restaurant_reservation_success(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test successfully creating a restaurant reservation as a tourist."""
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
    assert response.json()["message"] == "Reserva confirmada exitosamente"

    # Verify slot capacity was updated
    await db_session.refresh(slot)
    assert slot.current_capacity == 16  # 20 - 4


@pytest.mark.asyncio
async def test_create_restaurant_reservation_without_token(
    client: AsyncClient, restaurant_with_slot
):
    """Test creating a restaurant reservation without authentication fails."""
    restaurant = restaurant_with_slot["restaurant"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_restaurant_reservation_as_owner_fails(
    client: AsyncClient, owner_user, restaurant_with_slot
):
    """Test creating a restaurant reservation as an owner fails."""
    restaurant = restaurant_with_slot["restaurant"]
    token = owner_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "tourist" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_create_restaurant_reservation_slot_not_found(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test creating a reservation for a valid time auto-creates the slot."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-20",  # Different date, slot doesn't exist yet
        "reservation_time": "19:00:00",  # Valid time within opening hours
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should succeed and auto-create the slot
    assert response.status_code == 201
    data = response.json()
    assert data["message"] == "Reserva confirmada exitosamente"


@pytest.mark.asyncio
async def test_create_restaurant_reservation_insufficient_capacity(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test creating a reservation with insufficient capacity fails."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 25,  # More than available capacity (20)
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "capacidad" in detail or "capacity" in detail


@pytest.mark.asyncio
async def test_multiple_restaurant_reservations_update_capacity(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test multiple reservations correctly update slot capacity."""
    restaurant = restaurant_with_slot["restaurant"]
    slot = restaurant_with_slot["slot"]
    token = tourist_user["token"]

    # First reservation
    reservation_data_1 = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 4,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "payment_method": "efectivo",
    }

    response1 = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data_1,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response1.status_code == 201
    await db_session.refresh(slot)
    assert slot.current_capacity == 16  # 20 - 4

    # Second reservation
    reservation_data_2 = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 6,
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "jane.smith@example.com",
        "phone": "+0987654321",
        "payment_method": "transferencia",
    }

    response2 = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data_2,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response2.status_code == 201
    await db_session.refresh(slot)
    assert slot.current_capacity == 10  # 16 - 6


@pytest.mark.asyncio
async def test_get_restaurant_reservations_success(
    client: AsyncClient, owner_user, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test that an owner can successfully get reservations for their restaurant."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]

    # Create a reservation first
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        attendees=4,
        reservation_duration=1,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        payment_method=PaymentMethod.EFECTIVO,
        payment_confirmed=True,
        total_price=4000.0,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Now get the reservations as the owner
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["user_id"] == tourist.id
    assert reservations[0]["restaurant_id"] == restaurant.id
    assert reservations[0]["attendees"] == 4


@pytest.mark.asyncio
async def test_get_restaurant_reservations_without_token(
    client: AsyncClient, restaurant_with_slot
):
    """Test that getting restaurant reservations without authentication fails."""
    restaurant = restaurant_with_slot["restaurant"]

    response = await client.get(f"/api/v1/restaurants/reservations/{restaurant.id}")

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_reservations_as_tourist_fails(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that a tourist cannot get restaurant reservations."""
    restaurant = restaurant_with_slot["restaurant"]
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_reservations_wrong_owner(
    client: AsyncClient, db_session: AsyncSession, restaurant_with_slot
):
    """Test that an owner cannot get reservations for someone else's restaurant."""
    restaurant = restaurant_with_slot["restaurant"]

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
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_restaurant_reservations_not_found(
    client: AsyncClient, owner_user
):
    """Test getting reservations for a non-existent restaurant."""
    token = owner_user["token"]

    response = await client.get(
        "/api/v1/restaurants/reservations/99999",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_restaurant_reservations_no_reservations(
    client: AsyncClient, owner_user, restaurant_with_slot
):
    """Test getting reservations when there are none."""
    restaurant = restaurant_with_slot["restaurant"]
    token = owner_user["token"]

    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
