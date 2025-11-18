"""Tests for card expiry date validation in payment processing."""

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

    # Create opening hours configuration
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
async def test_card_payment_with_expired_card_past_year(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that payment fails with an expired card (past year)."""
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
        "expiry_date": "12/20",  # Expired (December 2020)
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "expirada" in detail or "expired" in detail


@pytest.mark.asyncio
async def test_card_payment_with_expired_card_past_month(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that payment fails with an expired card (past month in current year)."""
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
        "expiry_date": "01/24",  # Expired (January 2024)
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "expirada" in detail or "expired" in detail


@pytest.mark.asyncio
async def test_card_payment_with_future_expiry_date(
    client: AsyncClient, tourist_user, restaurant_with_slot, db_session: AsyncSession
):
    """Test that payment succeeds with a future expiry date."""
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
        "expiry_date": "12/30",  # Future date (December 2030)
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["payment_confirmed"] is True


@pytest.mark.asyncio
async def test_card_payment_with_invalid_month(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that payment fails with an invalid month (> 12)."""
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
        "expiry_date": "13/25",  # Invalid month
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "expiración" in detail or "expir" in detail


@pytest.mark.asyncio
async def test_card_payment_with_invalid_month_zero(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that payment fails with month = 0."""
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
        "expiry_date": "00/25",  # Invalid month (0)
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    detail = response.json()["detail"].lower()
    assert "expiración" in detail or "expir" in detail


@pytest.mark.asyncio
async def test_card_payment_with_malformed_expiry_date(
    client: AsyncClient, tourist_user, restaurant_with_slot
):
    """Test that payment fails with malformed expiry date."""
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
        "expiry_date": "AB/CD",  # Malformed
        "cvv": "123",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Pydantic schema validation catches this before payment processing
    assert response.status_code == 422
    assert "detail" in response.json()
