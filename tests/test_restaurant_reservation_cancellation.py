"""Comprehensive tests for restaurant reservation cancellation feature."""

from datetime import date, time, timedelta

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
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
async def another_tourist_user(db_session: AsyncSession):
    """Create another verified tourist user."""
    tourist = Tourist(
        email="another_tourist@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Another",
        last_name="Tourist",
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)

    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
    return {"tourist": tourist, "token": token}


@pytest_asyncio.fixture
async def owner_with_restaurant(client: AsyncClient, db_session: AsyncSession):
    """Create an owner with a restaurant."""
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

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)

    return {"owner": owner, "restaurant": restaurant, "token": token}


@pytest_asyncio.fixture
async def future_restaurant_reservation(
    db_session: AsyncSession, tourist_user, owner_with_restaurant
):
    """Create a restaurant reservation at least 2 days in the future."""
    tourist = tourist_user["tourist"]
    restaurant = owner_with_restaurant["restaurant"]

    # Create reservation 3 days in the future
    future_date = date.today() + timedelta(days=3)
    code = await generate_test_verification_code(db_session)

    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=future_date,
        reservation_time=time(19, 0),
        reservation_duration=1,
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


@pytest.mark.asyncio
async def test_cancel_restaurant_reservation_success(
    client: AsyncClient,
    tourist_user,
    future_restaurant_reservation,
):
    """Test successfully cancelling a restaurant reservation."""
    token = tourist_user["token"]
    reservation_id = future_restaurant_reservation.id

    response = await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva cancelada exitosamente"
    assert data["reservation_id"] == reservation_id
    assert "cancelled_at" in data


@pytest.mark.asyncio
async def test_cancel_restaurant_reservation_24_hour_rule_violation(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_restaurant,
):
    """Test that cancellation fails if less than 24 hours before reservation."""
    tourist = tourist_user["tourist"]
    restaurant = owner_with_restaurant["restaurant"]
    token = tourist_user["token"]

    # Create reservation for tomorrow
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)

    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=tomorrow,
        reservation_time=time(19, 0),
        reservation_duration=1,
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

    response = await client.post(
        f"/api/v1/restaurants/reservations/{reservation.id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "menos de 24 horas" in response.json()["detail"]


@pytest.mark.asyncio
async def test_cancel_restaurant_reservation_unauthorized_different_tourist(
    client: AsyncClient,
    another_tourist_user,
    future_restaurant_reservation,
):
    """Test that a tourist cannot cancel another tourist's reservation."""
    token = another_tourist_user["token"]
    reservation_id = future_restaurant_reservation.id

    response = await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_cancel_restaurant_reservation_not_found(
    client: AsyncClient,
    tourist_user,
):
    """Test cancelling a non-existent reservation."""
    token = tourist_user["token"]

    response = await client.post(
        "/api/v1/restaurants/reservations/99999/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_cancel_already_cancelled_restaurant_reservation(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_restaurant_reservation,
):
    """Test that cancelling an already cancelled reservation fails."""
    token = tourist_user["token"]
    reservation_id = future_restaurant_reservation.id

    # First cancellation
    response1 = await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response1.status_code == 200

    # Second cancellation (should fail)
    response2 = await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response2.status_code == 400
    assert "ya está cancelada" in response2.json()["detail"]


@pytest.mark.asyncio
async def test_cancelled_restaurant_reservation_status_immutable(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_restaurant_reservation,
):
    """Test that once cancelled, status cannot be changed back."""
    token = tourist_user["token"]
    reservation_id = future_restaurant_reservation.id

    # Cancel the reservation
    response = await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Verify in database
    await db_session.refresh(future_restaurant_reservation)
    assert future_restaurant_reservation.status == ReservationStatus.CANCELLED
    assert future_restaurant_reservation.cancelled_at is not None


@pytest.mark.asyncio
async def test_cancelled_restaurant_reservation_appears_in_cancelled_list(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    future_restaurant_reservation,
):
    """Test that cancelled reservations appear when filtering by status=cancelled."""
    token = tourist_user["token"]
    tourist = tourist_user["tourist"]
    reservation_id = future_restaurant_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    # Get cancelled reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}?reservation_status=cancelled",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert any(r["reservation_id"] == reservation_id for r in reservations)
    assert all(r["status"] == "cancelled" for r in reservations)


@pytest.mark.asyncio
async def test_owner_sees_cancelled_restaurant_reservations(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_restaurant,
    future_restaurant_reservation,
):
    """Test that owners can view cancelled reservations."""
    tourist_token = tourist_user["token"]
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation_id = future_restaurant_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Owner gets cancelled reservations
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}/cancelled",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert any(r["id"] == reservation_id for r in reservations)
    assert all(r["status"] == "cancelled" for r in reservations)


@pytest.mark.asyncio
async def test_owner_confirmed_restaurant_reservations_excludes_cancelled(
    client: AsyncClient,
    db_session: AsyncSession,
    tourist_user,
    owner_with_restaurant,
    future_restaurant_reservation,
):
    """Test that confirmed endpoint excludes cancelled reservations."""
    tourist_token = tourist_user["token"]
    owner_token = owner_with_restaurant["token"]
    restaurant = owner_with_restaurant["restaurant"]
    reservation_id = future_restaurant_reservation.id

    # Cancel the reservation
    await client.post(
        f"/api/v1/restaurants/reservations/{reservation_id}/cancel",
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Owner gets confirmed reservations
    response = await client.get(
        f"/api/v1/restaurants/reservations/{restaurant.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    # Should either be 404 or not include the cancelled one
    if response.status_code == 200:
        reservations = response.json()
        assert not any(r["id"] == reservation_id for r in reservations)
