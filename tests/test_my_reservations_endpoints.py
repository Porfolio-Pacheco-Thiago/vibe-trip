"""Tests for tourist 'my reservations' endpoints for specific restaurants and tours."""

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
from vibetrip_backend.models.reservation_status import ReservationStatus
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
async def another_restaurant(db_session: AsyncSession, owner_user):
    """Create another restaurant."""
    owner = owner_user["owner"]

    restaurant = Restaurant(
        owner_id=owner.id,
        title="Another Restaurant",
        description="Another great place",
        capacity=30,
        contact_email="another@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6B",
        postal_code="C1003",
        additional_info="Downtown",
        formatted_address="Av. Corrientes 5678, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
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


@pytest_asyncio.fixture
async def another_tour(db_session: AsyncSession, tours_agency):
    """Create another tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Night Tour",
        description="Night city tour",
        price=Decimal("150.00"),
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6B",
        postal_code="C1002",
        additional_info="Meeting point: Obelisk",
        formatted_address="Obelisco, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)

    return tour


# Restaurant reservations tests


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_success(
    client: AsyncClient, tourist_user, restaurant, db_session: AsyncSession
):
    """Test successfully getting my restaurant reservations."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservations for this tourist at this restaurant
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(reservation1)
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation1)
    await db_session.refresh(reservation2)

    # Get my reservations for this restaurant
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 2

    # Verify reservation details include reservation_id
    assert reservations[0]["id"] == reservation1.id
    assert reservations[0]["user_id"] == tourist.id
    assert reservations[0]["restaurant_id"] == restaurant.id
    assert reservations[0]["reservation_date"] == "2025-12-15"
    assert reservations[0]["reservation_time"] == "19:00:00"
    assert reservations[0]["attendees"] == 4
    assert reservations[0]["status"] == "confirmed"

    assert reservations[1]["id"] == reservation2.id


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_empty(
    client: AsyncClient, tourist_user, restaurant
):
    """Test getting my restaurant reservations when I have none."""
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 0


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_only_mine(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    restaurant,
    db_session: AsyncSession,
):
    """Test that I only see my own reservations, not other tourists'."""
    tourist = tourist_user["tourist"]
    another_tourist = another_tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservation for current tourist
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    my_reservation = RestaurantReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create reservation for another tourist
    other_reservation = RestaurantReservation(
        user_id=another_tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=date(2025, 12, 16),
        reservation_time=time(20, 0),
        reservation_duration=1,
        attendees=2,
        first_name="Another",
        last_name="Tourist",
        email="another@example.com",
        phone="+0987654321",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(my_reservation)
    db_session.add(other_reservation)
    await db_session.commit()
    await db_session.refresh(my_reservation)

    # Get my reservations
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == my_reservation.id
    assert reservations[0]["user_id"] == tourist.id


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_only_for_this_restaurant(
    client: AsyncClient,
    tourist_user,
    restaurant,
    another_restaurant,
    db_session: AsyncSession,
):
    """Test that I only see reservations for the specified restaurant."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservation for restaurant 1
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create reservation for restaurant 2
    reservation2 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=another_restaurant.id,
        reservation_date=date(2025, 12, 16),
        reservation_time=time(20, 0),
        reservation_duration=1,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(reservation1)
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation1)

    # Get my reservations for restaurant 1
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == reservation1.id
    assert reservations[0]["restaurant_id"] == restaurant.id


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_only_confirmed(
    client: AsyncClient, tourist_user, restaurant, db_session: AsyncSession
):
    """Test that only confirmed reservations are returned, not cancelled ones."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create confirmed reservation
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    confirmed_reservation = RestaurantReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create cancelled reservation
    cancelled_reservation = RestaurantReservation(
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
        status=ReservationStatus.CANCELLED,
        verification_code=code2,
    )
    db_session.add(confirmed_reservation)
    db_session.add(cancelled_reservation)
    await db_session.commit()
    await db_session.refresh(confirmed_reservation)

    # Get my reservations
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == confirmed_reservation.id
    assert reservations[0]["status"] == "confirmed"


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_restaurant_not_found(
    client: AsyncClient, tourist_user
):
    """Test getting reservations for non-existent restaurant."""
    token = tourist_user["token"]

    response = await client.get(
        "/api/v1/restaurants/99999/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "restaurante no encontrado" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_without_auth(
    client: AsyncClient, restaurant
):
    """Test that authentication is required."""
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me"
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_my_restaurant_reservations_as_owner_fails(
    client: AsyncClient, owner_user, restaurant
):
    """Test that owners cannot access this tourist endpoint."""
    owner_token = owner_user["token"]

    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reservations/me",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 403


# Tour reservations tests


@pytest.mark.asyncio
async def test_get_my_tour_reservations_success(
    client: AsyncClient, tourist_user, tour, db_session: AsyncSession
):
    """Test successfully getting my tour reservations."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservations for this tourist at this tour
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    reservation1 = TourReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    reservation2 = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 21),
        reservation_time=time(14, 0),
        reservation_duration=1,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(reservation1)
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation1)
    await db_session.refresh(reservation2)

    # Get my reservations for this tour
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 2

    # Verify reservation details include reservation_id
    assert reservations[0]["id"] == reservation1.id
    assert reservations[0]["tourist_id"] == tourist.id
    assert reservations[0]["tour_id"] == tour.id
    assert reservations[0]["reservation_date"] == "2025-12-20"
    assert reservations[0]["reservation_time"] == "10:30:00"
    assert reservations[0]["attendees"] == 2
    assert reservations[0]["status"] == "confirmed"

    assert reservations[1]["id"] == reservation2.id


@pytest.mark.asyncio
async def test_get_my_tour_reservations_empty(
    client: AsyncClient, tourist_user, tour
):
    """Test getting my tour reservations when I have none."""
    token = tourist_user["token"]

    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 0


@pytest.mark.asyncio
async def test_get_my_tour_reservations_only_mine(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    tour,
    db_session: AsyncSession,
):
    """Test that I only see my own tour reservations."""
    tourist = tourist_user["tourist"]
    another_tourist = another_tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservation for current tourist
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    my_reservation = TourReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create reservation for another tourist
    other_reservation = TourReservation(
        tourist_id=another_tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 21),
        reservation_time=time(14, 0),
        reservation_duration=1,
        attendees=3,
        first_name="Another",
        last_name="Tourist",
        email="another@example.com",
        phone="+0987654321",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(my_reservation)
    db_session.add(other_reservation)
    await db_session.commit()
    await db_session.refresh(my_reservation)

    # Get my reservations
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == my_reservation.id
    assert reservations[0]["tourist_id"] == tourist.id


@pytest.mark.asyncio
async def test_get_my_tour_reservations_only_for_this_tour(
    client: AsyncClient,
    tourist_user,
    tour,
    another_tour,
    db_session: AsyncSession,
):
    """Test that I only see reservations for the specified tour."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create reservation for tour 1
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    reservation1 = TourReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create reservation for tour 2
    reservation2 = TourReservation(
        tourist_id=tourist.id,
        tour_id=another_tour.id,
        reservation_date=date(2025, 12, 21),
        reservation_time=time(14, 0),
        reservation_duration=1,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        status=ReservationStatus.CONFIRMED,
        verification_code=code2,
    )
    db_session.add(reservation1)
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation1)

    # Get my reservations for tour 1
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == reservation1.id
    assert reservations[0]["tour_id"] == tour.id


@pytest.mark.asyncio
async def test_get_my_tour_reservations_only_confirmed(
    client: AsyncClient, tourist_user, tour, db_session: AsyncSession
):
    """Test that only confirmed tour reservations are returned."""
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]

    # Create confirmed reservation
    code1 = await generate_test_verification_code(db_session)
    code2 = await generate_test_verification_code(db_session)
    confirmed_reservation = TourReservation(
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
        status=ReservationStatus.CONFIRMED,
        verification_code=code1,
    )
    # Create cancelled reservation
    cancelled_reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=date(2025, 12, 21),
        reservation_time=time(14, 0),
        reservation_duration=1,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        status=ReservationStatus.CANCELLED,
        verification_code=code2,
    )
    db_session.add(confirmed_reservation)
    db_session.add(cancelled_reservation)
    await db_session.commit()
    await db_session.refresh(confirmed_reservation)

    # Get my reservations
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    reservations = response.json()
    assert len(reservations) == 1
    assert reservations[0]["id"] == confirmed_reservation.id
    assert reservations[0]["status"] == "confirmed"


@pytest.mark.asyncio
async def test_get_my_tour_reservations_tour_not_found(
    client: AsyncClient, tourist_user
):
    """Test getting reservations for non-existent tour."""
    token = tourist_user["token"]

    response = await client.get(
        "/api/v1/tours/99999/reservations/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "tour no encontrado" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_get_my_tour_reservations_without_auth(
    client: AsyncClient, tour
):
    """Test that authentication is required for tour reservations."""
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me"
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_my_tour_reservations_as_owner_fails(
    client: AsyncClient, owner_user, tour
):
    """Test that owners cannot access this tourist endpoint for tours."""
    owner_token = owner_user["token"]

    response = await client.get(
        f"/api/v1/tours/{tour.id}/reservations/me",
        headers={"Authorization": f"Bearer {owner_token}"},
    )

    assert response.status_code == 403
