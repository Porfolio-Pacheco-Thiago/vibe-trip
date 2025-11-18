"""Tests for reservation time validation."""

from datetime import date, time

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.tourist import Tourist


@pytest.mark.asyncio
async def test_reject_reservation_with_minutes(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that reservation times with non-zero minutes are rejected."""
    # Create owner
    owner = Owner(
        email="owner@test.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create restaurant
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place",
        capacity=50,
        contact_email="restaurant@test.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJtest",
        postal_code="C1002",
        additional_info="Near park",
        formatted_address="Av. Test 1234",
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
        duration=2,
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

    # Create slot at 14:00
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 12, 15),
        start_time=time(14, 0),  # 14:00 exactly
        current_capacity=20,
        duration=2,
    )
    db_session.add(slot)
    await db_session.commit()

    # Create tourist
    tourist = Tourist(
        email="tourist@test.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    # Try to book at 14:30 (should fail)
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "14:30:00",  # Invalid - has minutes
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john@test.com",
        "phone": "+123456789",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "hora exacta" in response.json()["detail"].lower() or "horas exactas" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_reject_reservation_with_seconds(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that reservation times with non-zero seconds are rejected."""
    # Create owner
    owner = Owner(
        email="owner2@test.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create restaurant
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant 2",
        description="A great place",
        capacity=50,
        contact_email="restaurant2@test.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJtest2",
        postal_code="C1002",
        additional_info="Near park",
        formatted_address="Av. Test 1234",
        latitude=-34.5975,
        longitude=-58.3817,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    # Create slot at 16:00
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 12, 15),
        start_time=time(16, 0),  # 16:00 exactly
        current_capacity=20,
        duration=2,
    )
    db_session.add(slot)
    await db_session.commit()

    # Create tourist
    tourist = Tourist(
        email="tourist2@test.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    # Try to book at 16:00:30 (should fail)
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "16:00:30",  # Invalid - has seconds
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john@test.com",
        "phone": "+123456789",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "hora exacta" in response.json()["detail"].lower() or "horas exactas" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_accept_reservation_on_exact_hour(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that reservation times on exact hours are accepted."""
    # Create owner
    owner = Owner(
        email="owner3@test.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    # Create restaurant
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant 3",
        description="A great place",
        capacity=50,
        contact_email="restaurant3@test.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJtest3",
        postal_code="C1002",
        additional_info="Near park",
        formatted_address="Av. Test 1234",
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
        duration=2,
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

    # Create slot at 14:00
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=date(2025, 12, 15),
        start_time=time(14, 0),  # 14:00 exactly
        current_capacity=20,
        duration=2,
    )
    db_session.add(slot)
    await db_session.commit()

    # Create tourist
    tourist = Tourist(
        email="tourist3@test.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    # Book at 14:00 (should succeed)
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "14:00:00",  # Valid - exact hour
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john@test.com",
        "phone": "+123456789",
        "payment_method": "efectivo",
    }

    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    assert response.json()["message"] == "Reserva confirmada exitosamente"
