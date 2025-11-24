"""Tests for reservation verification functionality."""

from datetime import date, time
from decimal import Decimal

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
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.reservation_status import ReservationStatus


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
async def tourist_user2(db_session: AsyncSession):
    """Create a second verified tourist user."""
    tourist = Tourist(
        email="tourist2@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist2",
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
async def owner_user2(db_session: AsyncSession):
    """Create a second verified owner user."""
    owner = Owner(
        email="owner2@example.com",
        hashed_password=hash_password("password123!"),
        name="Test Owner 2",
        is_verified=True,
    )
    db_session.add(owner)
    await db_session.commit()
    await db_session.refresh(owner)

    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    return {"owner": owner, "token": token}


@pytest_asyncio.fixture
async def restaurant_with_reservation(db_session: AsyncSession, owner_user, tourist_user):
    """Create a restaurant with a reservation."""
    owner = owner_user["owner"]
    tourist = tourist_user["tourist"]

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

    reservation = RestaurantReservation(
        restaurant_id=restaurant.id,
        user_id=tourist.id,
        reservation_date=date(2023, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="John",
        last_name="Doe",
        email="john.doe@example.com",
        phone="+1234567890",
        verification_code="ABC123",
        verificated=False,
        status=ReservationStatus.CONFIRMED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return {"restaurant": restaurant, "reservation": reservation}


@pytest_asyncio.fixture
async def tour_with_reservation(db_session: AsyncSession, owner_user, tourist_user):
    """Create a tour with a reservation."""
    owner = owner_user["owner"]
    tourist = tourist_user["tourist"]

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

    availability = TourOpeningHours(
        tour_id=tour.id,
        capacity=15,
        duration=2,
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
    )
    db_session.add(availability)
    await db_session.commit()

    reservation = TourReservation(
        tour_id=tour.id,
        tourist_id=tourist.id,
        reservation_date=date(2023, 12, 15),
        reservation_time=time(14, 0),
        reservation_duration=2,
        attendees=2,
        first_name="Jane",
        last_name="Smith",
        email="jane.smith@example.com",
        phone="+9876543210",
        verification_code="XYZ789",
        verificated=False,
        status=ReservationStatus.CONFIRMED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return {"tour": tour, "reservation": reservation}


# ========== Restaurant Reservation Code Retrieval Tests ==========

@pytest.mark.asyncio
async def test_get_restaurant_reservation_code_success(
    client: AsyncClient, tourist_user, restaurant_with_reservation
):
    """Test tourist can retrieve their own reservation code."""
    reservation = restaurant_with_reservation["reservation"]
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/restaurants/reservations/{reservation.id}/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["reservation_id"] == reservation.id
    assert data["verification_code"] == "ABC123"


@pytest.mark.asyncio
async def test_get_restaurant_reservation_code_unauthorized_tourist(
    client: AsyncClient, tourist_user2, restaurant_with_reservation
):
    """Test tourist cannot retrieve another tourist's reservation code."""
    reservation = restaurant_with_reservation["reservation"]
    token = tourist_user2["token"]

    response = await client.get(
        f"/api/v1/restaurants/reservations/{reservation.id}/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_restaurant_reservation_code_not_found(
    client: AsyncClient, tourist_user
):
    """Test getting code for non-existent reservation."""
    token = tourist_user["token"]

    response = await client.get(
        "/api/v1/restaurants/reservations/99999/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_restaurant_reservation_code_requires_auth(
    client: AsyncClient, restaurant_with_reservation
):
    """Test getting reservation code requires authentication."""
    reservation = restaurant_with_reservation["reservation"]

    response = await client.get(
        f"/api/v1/restaurants/reservations/{reservation.id}/code",
    )

    assert response.status_code == 403


# ========== Tour Reservation Code Retrieval Tests ==========

@pytest.mark.asyncio
async def test_get_tour_reservation_code_success(
    client: AsyncClient, tourist_user, tour_with_reservation
):
    """Test tourist can retrieve their own reservation code."""
    reservation = tour_with_reservation["reservation"]
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/tours/reservations/{reservation.id}/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["reservation_id"] == reservation.id
    assert data["verification_code"] == "XYZ789"


@pytest.mark.asyncio
async def test_get_tour_reservation_code_unauthorized_tourist(
    client: AsyncClient, tourist_user2, tour_with_reservation
):
    """Test tourist cannot retrieve another tourist's reservation code."""
    reservation = tour_with_reservation["reservation"]
    token = tourist_user2["token"]

    response = await client.get(
        f"/api/v1/tours/reservations/{reservation.id}/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_tour_reservation_code_not_found(
    client: AsyncClient, tourist_user
):
    """Test getting code for non-existent reservation."""
    token = tourist_user["token"]

    response = await client.get(
        "/api/v1/tours/reservations/99999/code",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


# ========== Restaurant Reservation Verification Tests ==========

@pytest.mark.asyncio
async def test_verify_restaurant_reservation_success(
    client: AsyncClient, owner_user, restaurant_with_reservation, db_session: AsyncSession
):
    """Test owner can verify a reservation with correct code."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "ABC123"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva verificada exitosamente"
    assert data["reservation_id"] == reservation.id
    assert data["verificated"] is True

    # Verify in database
    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_wrong_code(
    client: AsyncClient, owner_user, restaurant_with_reservation, db_session: AsyncSession
):
    """Test verification fails with wrong code."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user["token"]
    original_verificated = reservation.verificated

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "WRONG1"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "Código de verificación incorrecto" in response.json()["detail"]

    # Verify reservation remains untouched
    await db_session.refresh(reservation)
    assert reservation.verificated == original_verificated


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_case_insensitive(
    client: AsyncClient, owner_user, restaurant_with_reservation, db_session: AsyncSession
):
    """Test verification code comparison is case-insensitive."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "abc123"},  # lowercase
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_idempotent(
    client: AsyncClient, owner_user, restaurant_with_reservation, db_session: AsyncSession
):
    """Test verification is idempotent - can verify already verified reservation."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user["token"]

    # First verification
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)

    # Verify again with correct code
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "ABC123"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_unauthorized_owner(
    client: AsyncClient, owner_user2, restaurant_with_reservation
):
    """Test owner cannot verify reservations for restaurants they don't own."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user2["token"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "ABC123"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_not_found(
    client: AsyncClient, owner_user, restaurant_with_reservation
):
    """Test verifying non-existent reservation."""
    restaurant = restaurant_with_reservation["restaurant"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/99999/verify",
        json={"verification_code": "ABC123"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_requires_auth(
    client: AsyncClient, restaurant_with_reservation
):
    """Test verification requires authentication."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "ABC123"},
    )

    assert response.status_code == 403


# ========== Tour Reservation Verification Tests ==========

@pytest.mark.asyncio
async def test_verify_tour_reservation_success(
    client: AsyncClient, owner_user, tour_with_reservation, db_session: AsyncSession
):
    """Test owner can verify a tour reservation with correct code."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "XYZ789"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "Reserva verificada exitosamente"
    assert data["reservation_id"] == reservation.id
    assert data["verificated"] is True

    # Verify in database
    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_tour_reservation_wrong_code(
    client: AsyncClient, owner_user, tour_with_reservation, db_session: AsyncSession
):
    """Test verification fails with wrong code."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user["token"]
    original_verificated = reservation.verificated

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "WRONG1"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "Código de verificación incorrecto" in response.json()["detail"]

    # Verify reservation remains untouched
    await db_session.refresh(reservation)
    assert reservation.verificated == original_verificated


@pytest.mark.asyncio
async def test_verify_tour_reservation_case_insensitive(
    client: AsyncClient, owner_user, tour_with_reservation, db_session: AsyncSession
):
    """Test verification code comparison is case-insensitive."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "xyz789"},  # lowercase
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_tour_reservation_idempotent(
    client: AsyncClient, owner_user, tour_with_reservation, db_session: AsyncSession
):
    """Test verification is idempotent - can verify already verified reservation."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user["token"]

    # First verification
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)

    # Verify again with correct code
    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "XYZ789"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    await db_session.refresh(reservation)
    assert reservation.verificated is True


@pytest.mark.asyncio
async def test_verify_tour_reservation_unauthorized_owner(
    client: AsyncClient, owner_user2, tour_with_reservation
):
    """Test owner cannot verify reservations for tours they don't own."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user2["token"]

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "XYZ789"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_verify_tour_reservation_not_found(
    client: AsyncClient, owner_user, tour_with_reservation
):
    """Test verifying non-existent reservation."""
    tour = tour_with_reservation["tour"]
    token = owner_user["token"]

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/99999/verify",
        json={"verification_code": "XYZ789"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_verify_tour_reservation_requires_auth(
    client: AsyncClient, tour_with_reservation
):
    """Test verification requires authentication."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "XYZ789"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_verify_restaurant_reservation_future_date(
    client: AsyncClient, owner_user, restaurant_with_reservation, db_session: AsyncSession
):
    """Test verification fails if reservation is in the future."""
    restaurant = restaurant_with_reservation["restaurant"]
    reservation = restaurant_with_reservation["reservation"]
    token = owner_user["token"]

    # Set reservation date to future
    reservation.reservation_date = date(2026, 12, 15)
    await db_session.commit()
    await db_session.refresh(reservation)

    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": "ABC123"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "Solo se pueden verificar reservas de fechas pasadas" in response.json()["detail"]


@pytest.mark.asyncio
async def test_verify_tour_reservation_future_date(
    client: AsyncClient, owner_user, tour_with_reservation, db_session: AsyncSession
):
    """Test verification fails if reservation is in the future."""
    tour = tour_with_reservation["tour"]
    reservation = tour_with_reservation["reservation"]
    token = owner_user["token"]

    # Set reservation date to future
    reservation.reservation_date = date(2026, 12, 15)
    await db_session.commit()
    await db_session.refresh(reservation)

    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": "XYZ789"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "Solo se pueden verificar reservas de fechas pasadas" in response.json()["detail"]

