"""Comprehensive tests for owner-initiated restaurant reservation cancellation (US-33)."""

from datetime import date, time, timedelta, datetime

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.reservation_status import ReservationStatus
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
async def owner_with_restaurant(db_session: AsyncSession):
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
        description="Great food",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1234, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3736,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    return {"owner": owner, "restaurant": restaurant, "token": token}


@pytest_asyncio.fixture
async def another_owner_with_restaurant(db_session: AsyncSession):
    """Create another owner with a different restaurant."""
    owner = Owner(
        email="another_owner@example.com",
        hashed_password=hash_password("password123!"),
        name="Another Owner",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Another Restaurant",
        description="Different food",
        capacity=30,
        contact_email="another@example.com",
        country="Argentina",
        locality="Córdoba",
        place_id="ChIJWRrZJd_RXZYRqjzW2GX3kIQ",
        postal_code="X5000",
        additional_info="Ground floor",
        formatted_address="San Martín 456, Córdoba",
        latitude=-31.4201,
        longitude=-64.1888,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    return {"owner": owner, "restaurant": restaurant, "token": token}


@pytest_asyncio.fixture
async def restaurant_reservation_tomorrow(
    db_session: AsyncSession, tourist_user, owner_with_restaurant
):
    """Create a restaurant reservation for tomorrow (within 24-hour window)."""
    tourist = tourist_user["tourist"]
    restaurant = owner_with_restaurant["restaurant"]

    # Create reservation for tomorrow (less than 24 hours - tourist couldn't cancel)
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)

    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=tomorrow,
        reservation_time=time(19, 0),
        reservation_duration=2,
        attendees=4,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return reservation


@pytest_asyncio.fixture
async def restaurant_reservation_future(
    db_session: AsyncSession, tourist_user, owner_with_restaurant
):
    """Create a restaurant reservation well into the future."""
    tourist = tourist_user["tourist"]
    restaurant = owner_with_restaurant["restaurant"]

    # Create reservation 7 days in the future
    future_date = date.today() + timedelta(days=7)
    code = await generate_test_verification_code(db_session)

    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=future_date,
        reservation_time=time(20, 0),
        reservation_duration=2,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return reservation


@pytest_asyncio.fixture
async def restaurant_slot_for_tomorrow(db_session: AsyncSession, owner_with_restaurant):
    """Create a restaurant slot for tomorrow with limited capacity."""
    restaurant = owner_with_restaurant["restaurant"]
    tomorrow = date.today() + timedelta(days=1)

    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        slot_date=tomorrow,
        start_time=time(19, 0),
        duration=2,
        current_capacity=16,  # 20 total - 4 reserved
    )
    db_session.add(slot)
    await db_session.commit()
    await db_session.refresh(slot)

    return slot


@pytest.mark.asyncio
async def test_owner_can_cancel_reservation_within_24_hours(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_tomorrow,
    restaurant_slot_for_tomorrow,
):
    """Test that owner can cancel reservation even within 24-hour window (no restriction)."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_tomorrow

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva cancelada exitosamente"
    assert data["reservation_id"] == reservation.id
    assert "cancelled_at" in data
    assert data["cancelled_at"] is not None

    # Verify reservation status in database
    await db_session.refresh(reservation)
    assert reservation.status == ReservationStatus.CANCELLED
    assert reservation.cancelled_at is not None


@pytest.mark.asyncio
async def test_owner_can_cancel_future_reservation(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that owner can cancel reservation well in advance."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva cancelada exitosamente"
    assert data["reservation_id"] == reservation.id

    # Verify reservation status in database
    await db_session.refresh(reservation)
    assert reservation.status == ReservationStatus.CANCELLED


@pytest.mark.asyncio
async def test_owner_cannot_cancel_another_owners_reservation(
    client: AsyncClient,
    another_owner_with_restaurant,
    restaurant_reservation_future,
    owner_with_restaurant,
):
    """Test that owner cannot cancel reservations for restaurants they don't own."""
    another_owner_token = another_owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]  # Different owner's restaurant
    reservation = restaurant_reservation_future

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {another_owner_token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_owner_cancel_nonexistent_reservation(
    client: AsyncClient,
    owner_with_restaurant,
):
    """Test cancelling a non-existent reservation."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/99999/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_owner_cancel_nonexistent_restaurant(
    client: AsyncClient,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test cancelling a reservation for a non-existent restaurant."""
    owner_token = owner_with_restaurant["token"]
    reservation = restaurant_reservation_future

    response = await client.post(
        f"/api/v1/restaurants/reservations/99999/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 404
    assert "Restaurante no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_owner_cancel_already_cancelled_reservation(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that owner cannot cancel an already cancelled reservation."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    # First cancellation (should succeed)
    response1 = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert response1.status_code == 200

    # Second cancellation (should fail)
    response2 = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response2.status_code == 400
    assert "ya está cancelada" in response2.json()["detail"]


@pytest.mark.asyncio
async def test_owner_cancel_restores_slot_capacity(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_tomorrow,
    restaurant_slot_for_tomorrow,
):
    """Test that cancelling a reservation restores slot capacity."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_tomorrow
    slot = restaurant_slot_for_tomorrow

    # Verify initial capacity (20 total - 4 reserved = 16 available)
    assert slot.current_capacity == 16

    # Cancel reservation
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert response.status_code == 200

    # Verify capacity restored (16 + 4 attendees = 20)
    await db_session.refresh(slot)
    assert slot.current_capacity == 20


@pytest.mark.asyncio
async def test_cancelled_by_owner_appears_in_cancelled_list(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that owner-cancelled reservations appear in cancelled list."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    # Cancel the reservation
    await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Get cancelled reservations
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}/cancelled",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) >= 1
    assert any(r["id"] == reservation.id for r in reservations)
    assert all(r["status"] == "cancelled" for r in reservations)


@pytest.mark.asyncio
async def test_cancelled_by_owner_not_in_confirmed_list(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that owner-cancelled reservations don't appear in confirmed list."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    # Cancel the reservation
    await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Get confirmed reservations
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Should either be 404 (no confirmed reservations) or not include the cancelled one
    if response.status_code == 200:
        reservations = response.json()
        assert not any(r["id"] == reservation.id for r in reservations)
    else:
        assert response.status_code == 404


@pytest.mark.asyncio
async def test_owner_cancel_without_authentication(
    client: AsyncClient,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that cancellation without authentication fails."""
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
    )

    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_owner_can_cancel_multiple_reservations(
    client: AsyncClient,
    db_session: AsyncSession,
    owner_with_restaurant,
    tourist_user,
):
    """Test that owner can cancel multiple reservations."""
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    tourist = tourist_user["tourist"]

    # Create 3 reservations
    reservations = []
    for i in range(3):
        future_date = date.today() + timedelta(days=3 + i)
        code = await generate_test_verification_code(db_session)
        reservation = RestaurantReservation(
            user_id=tourist.id,
            restaurant_id=restaurant.id,
            reservation_date=future_date,
            reservation_time=time(19, 0),
            reservation_duration=2,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="1234567890",
            status=ReservationStatus.CONFIRMED,
            verification_code=code,
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()

    # Cancel all 3
    for reservation in reservations:
        await db_session.refresh(reservation)
        response = await client.post(
            f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
            headers={"Authorization": f"Bearer {owner_token}"},
        )
        assert response.status_code == 200

    # Verify all are cancelled
    for reservation in reservations:
        await db_session.refresh(reservation)
        assert reservation.status == ReservationStatus.CANCELLED
        assert reservation.cancelled_at is not None


@pytest.mark.asyncio
async def test_owner_cancel_reservation_with_wrong_restaurant_id(
    client: AsyncClient,
    owner_with_restaurant,
    another_owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that providing wrong restaurant_id results in 404."""
    owner_token = owner_with_restaurant["token"]
    another_restaurant = another_owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future  # belongs to owner_with_restaurant

    # Try to cancel using another restaurant's ID
    response = await client.post(
        f"/api/v1/restaurants/reservations/{another_restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Should fail with 403 (not owner's restaurant) or 404 (reservation not found for this restaurant)
    assert response.status_code in [403, 404]


@pytest.mark.asyncio
async def test_tourist_cannot_use_owner_endpoint(
    client: AsyncClient,
    tourist_user,
    owner_with_restaurant,
    restaurant_reservation_future,
):
    """Test that tourist cannot use owner cancellation endpoint."""
    tourist_token = tourist_user["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation = restaurant_reservation_future

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Should fail with 403 or 401 (wrong role)
    assert response.status_code in [401, 403]
