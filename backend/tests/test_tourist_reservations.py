"""Tests for tourist get_reservations endpoint."""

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
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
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
async def restaurant(db_session: AsyncSession, owner_user):
    """Create a restaurant."""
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

    return restaurant


@pytest_asyncio.fixture
async def tours_agency(db_session: AsyncSession, owner_user):
    """Create a tours agency."""
    owner = owner_user["owner"]

    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="Best tours in town",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="City center",
        formatted_address="Av. Corrientes 5678, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(agency)
    await db_session.commit()
    await db_session.refresh(agency)

    return agency


@pytest_asyncio.fixture
async def tour(db_session: AsyncSession, tours_agency):
    """Create a tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="City Tour",
        description="Amazing city tour",
        price=Decimal("100.00"),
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

    return tour


@pytest.mark.asyncio
async def test_get_reservations_restaurant_only(
    client: AsyncClient, tourist_user, restaurant, db_session: AsyncSession
):
    """Test successfully getting restaurant reservations for a tourist."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create a restaurant reservation
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Get reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["place_name"] == "Test Restaurant"
    assert reservations[0]["reservation_date"] == "2025-12-15"
    assert reservations[0]["reservation_time"] == "19:00:00"
    assert reservations[0]["attendees"] == 4
    assert reservations[0]["reservation_id"] == reservation.id
    assert reservations[0]["restaurant_id"] == restaurant.id
    assert reservations[0]["tour_id"] is None


@pytest.mark.asyncio
async def test_get_reservations_tour_only(
    client: AsyncClient, tourist_user, tour, db_session: AsyncSession
):
    """Test successfully getting tour reservations for a tourist."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create a tour reservation
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 20),
        reservation_time=time(10, 30),
        reservation_duration=1,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Get reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["place_name"] == "City Tour"
    assert reservations[0]["reservation_date"] == "2025-12-20"
    assert reservations[0]["reservation_time"] == "10:30:00"
    assert reservations[0]["attendees"] == 2
    assert reservations[0]["reservation_id"] == reservation.id
    assert reservations[0]["tour_id"] == tour.id
    assert reservations[0]["restaurant_id"] is None


@pytest.mark.asyncio
async def test_get_reservations_mixed(
    client: AsyncClient, tourist_user, restaurant, tour, db_session: AsyncSession
):
    """Test successfully getting both restaurant and tour reservations."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create a restaurant reservation
    code1 = await generate_test_verification_code(db_session)
    restaurant_reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code1,
    )
    db_session.add(restaurant_reservation)

    # Create a tour reservation
    code2 = await generate_test_verification_code(db_session)
    tour_reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 20),
        reservation_time=time(10, 30),
        reservation_duration=1,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code2,
    )
    db_session.add(tour_reservation)
    await db_session.commit()
    await db_session.refresh(restaurant_reservation)
    await db_session.refresh(tour_reservation)

    # Get reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 2

    # Verify both reservations are present
    restaurant_res = next(
        (r for r in reservations if r["place_name"] == "Test Restaurant"), None
    )
    tour_res = next((r for r in reservations if r["place_name"] == "City Tour"), None)

    assert restaurant_res is not None
    assert tour_res is not None

    assert restaurant_res["reservation_id"] == restaurant_reservation.id
    assert restaurant_res["restaurant_id"] == restaurant.id
    assert restaurant_res["tour_id"] is None

    assert tour_res["reservation_id"] == tour_reservation.id
    assert tour_res["tour_id"] == tour.id
    assert tour_res["restaurant_id"] is None


@pytest.mark.asyncio
async def test_get_reservations_multiple_of_same_type(
    client: AsyncClient, tourist_user, restaurant, db_session: AsyncSession
):
    """Test getting multiple reservations of the same type."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create multiple restaurant reservations
    code1 = await generate_test_verification_code(db_session)
    reservation1 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code1,
    )
    code2 = await generate_test_verification_code(db_session)
    reservation2 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 16),
        reservation_time=time(20, 0),
        reservation_duration=1,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code2,
    )
    db_session.add(reservation1)
    db_session.add(reservation2)
    await db_session.commit()

    # Get reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 2
    assert all(r["place_name"] == "Test Restaurant" for r in reservations)


@pytest.mark.asyncio
async def test_get_reservations_no_reservations(
    client: AsyncClient, tourist_user
):
    """Test getting reservations when tourist has none."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Get reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "no reservations" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_reservations_tourist_not_found(
    client: AsyncClient, tourist_user
):
    """Test getting reservations for a non-existent tourist."""
    token = tourist_user["token"]

    # Get reservations for non-existent tourist
    response = await client.get(
        "/api/v1/tourists/reservations/99999",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "turista no encontrado" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_reservations_unauthorized_different_tourist(
    client: AsyncClient, tourist_user, another_tourist_user, restaurant, db_session: AsyncSession
):
    """Test that a tourist cannot see another tourist's reservations."""
    tourist = tourist_user["tourist"]
    another_tourist = another_tourist_user["tourist"]
    token = tourist_user["token"]

    # Create a reservation for another_tourist
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=another_tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 15),
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="Another",
        last_name="Tourist",
        email="another_tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()

    # Try to get another tourist's reservations
    response = await client.get(
        f"/api/v1/tourists/reservations/{another_tourist.id}",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "no tienes permiso" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_reservations_without_token(
    client: AsyncClient, tourist_user
):
    """Test getting reservations without authentication fails."""
    tourist = tourist_user["tourist"]

    response = await client.get(f"/api/v1/tourists/reservations/{tourist.id}")

    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_reservations_as_owner_fails(
    client: AsyncClient, tourist_user, owner_user
):
    """Test that an owner cannot access tourist reservations endpoint."""
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]

    response = await client.get(
        f"/api/v1/tourists/reservations/{tourist.id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 403
