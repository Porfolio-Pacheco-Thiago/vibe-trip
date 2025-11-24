"""Tests for gamification points earning feature."""

from datetime import date, time, timedelta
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
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.reservation_status import ReservationStatus
from tests.conftest import generate_test_verification_code


@pytest_asyncio.fixture
async def tourist_user(db_session: AsyncSession):
    """Create a verified tourist user with 0 gamification points."""
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123!"),
        first_name="Test",
        last_name="Tourist",
        is_verified=True,
        gamification_points=0,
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

    return {"restaurant": restaurant}


@pytest_asyncio.fixture
async def tour_with_slot(db_session: AsyncSession, owner_user):
    """Create a tour with an available slot."""
    owner = owner_user["owner"]

    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="A great tours agency",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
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
        saturday_open_hour=time(10, 0),
        saturday_close_hour=time(18, 0),
    )
    db_session.add(availability)
    await db_session.commit()

    return {"tour": tour, "agency": agency}


@pytest_asyncio.fixture
async def restaurant_with_past_reservation(db_session: AsyncSession, owner_user, tourist_user):
    """Create a restaurant with a past reservation."""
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

    # Create a past reservation
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        restaurant_id=restaurant.id,
        user_id=tourist.id,
        reservation_date=yesterday,
        reservation_time=time(19, 0),
        reservation_duration=1,
        attendees=4,
        first_name="John",
        last_name="Doe",
        email="john.doe@example.com",
        phone="+1234567890",
        verification_code=code,
        verificated=False,
        status=ReservationStatus.CONFIRMED,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return {"restaurant": restaurant, "reservation": reservation}


@pytest_asyncio.fixture
async def tour_with_past_reservation(db_session: AsyncSession, owner_user, tourist_user):
    """Create a tour with a past reservation."""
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

    # Create a past reservation
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tour_id=tour.id,
        tourist_id=tourist.id,
        reservation_date=yesterday,
        reservation_time=time(14, 0),
        reservation_duration=2,
        attendees=2,
        first_name="Jane",
        last_name="Smith",
        email="jane.smith@example.com",
        phone="+9876543210",
        verification_code=code,
        verificated=False,
        status=ReservationStatus.CONFIRMED,
        final_price=tour.price * Decimal("2"),  # price * attendees
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    return {"tour": tour, "reservation": reservation}


# ========== Restaurant Reservation Verification Points Tests ==========

@pytest.mark.asyncio
async def test_restaurant_reservation_verification_awards_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that verifying a restaurant reservation awards 10 points (1 dollar * 10)."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    # Verify initial points are 0
    assert tourist.gamification_points == 0

    # Verify the reservation
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    # Check that tourist earned 10 points (1 dollar * 10)
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 10


@pytest.mark.asyncio
async def test_restaurant_reservation_verification_no_double_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that verifying an already verified reservation doesn't award points again."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    # First verification
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)
    await db_session.refresh(tourist)

    initial_points = tourist.gamification_points

    # Verify again (should not award points)
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200

    # Check that points didn't increase
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


@pytest.mark.asyncio
async def test_restaurant_reservation_verification_wrong_code_no_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that wrong verification code doesn't award points."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    initial_points = tourist.gamification_points

    # Try to verify with wrong code (using valid format but wrong code)
    wrong_code = "9999"  # Valid 4-character format but wrong code
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": wrong_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400

    # Check that points didn't change
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


# ========== Tour Reservation Verification Points Tests ==========

@pytest.mark.asyncio
async def test_tour_reservation_verification_awards_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    tour_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that verifying a tour reservation awards points based on price (price * attendees * 10)."""
    tour = tour_with_past_reservation["tour"]
    reservation = tour_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    # Verify initial points are 0
    assert tourist.gamification_points == 0

    # Calculate expected points: price (29.99) * attendees (2) * 10 = 599.8 -> 599 (int)
    expected_points = int(float(tour.price * reservation.attendees) * 10)

    # Verify the reservation
    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["verificated"] is True

    # Check that tourist earned the correct points
    await db_session.refresh(tourist)
    assert tourist.gamification_points == expected_points


@pytest.mark.asyncio
async def test_tour_reservation_verification_no_double_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    tour_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that verifying an already verified tour reservation doesn't award points again."""
    tour = tour_with_past_reservation["tour"]
    reservation = tour_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    # First verification
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)
    await db_session.refresh(tourist)

    initial_points = tourist.gamification_points

    # Verify again (should not award points)
    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200

    # Check that points didn't increase
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


@pytest.mark.asyncio
async def test_tour_reservation_verification_wrong_code_no_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    tour_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that wrong verification code doesn't award points."""
    tour = tour_with_past_reservation["tour"]
    reservation = tour_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    token = owner_user["token"]

    initial_points = tourist.gamification_points

    # Try to verify with wrong code (using valid format but wrong code)
    wrong_code = "9999"  # Valid 4-character format but wrong code
    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": wrong_code},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400

    # Check that points didn't change
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


# ========== Review Creation Points Tests ==========

@pytest.mark.asyncio
async def test_restaurant_review_with_verified_reservation_awards_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that creating a review for a verified restaurant reservation awards 100 points."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]
    tourist_token = tourist_user["token"]

    # First verify the reservation
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)

    # Verify initial points are 0 (or whatever they were after verification)
    initial_points = tourist.gamification_points

    # Create a review with the verified reservation
    review_data = {
        "title": "Great restaurant!",
        "description": "Had a wonderful time.",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    assert response.status_code == 201

    # Check that tourist earned 100 points
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points + 100


@pytest.mark.asyncio
async def test_tour_review_with_verified_reservation_awards_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    tour_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that creating a review for a verified tour reservation awards 100 points."""
    tour = tour_with_past_reservation["tour"]
    reservation = tour_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    tourist_token = tourist_user["token"]

    # First verify the reservation
    reservation.verificated = True
    await db_session.commit()
    await db_session.refresh(reservation)

    # Verify initial points
    initial_points = tourist.gamification_points

    # Create a review with the verified reservation
    review_data = {
        "title": "Amazing tour!",
        "description": "Had a great experience.",
        "rating": 5,
        "tour_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    assert response.status_code == 201

    # Check that tourist earned 100 points
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points + 100


@pytest.mark.asyncio
async def test_review_without_reservation_no_points(
    client: AsyncClient,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that creating a review without a reservation doesn't award points."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    tourist = tourist_user["tourist"]
    tourist_token = tourist_user["token"]

    initial_points = tourist.gamification_points

    # Create a review without a reservation
    review_data = {
        "title": "Great restaurant!",
        "description": "Had a wonderful time.",
        "rating": 5,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    assert response.status_code == 201

    # Check that points didn't change
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


@pytest.mark.asyncio
async def test_review_with_unverified_reservation_no_points(
    client: AsyncClient,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test that creating a review with an unverified reservation doesn't award points."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    tourist_token = tourist_user["token"]

    # Ensure reservation is not verified
    reservation.verificated = False
    await db_session.commit()
    await db_session.refresh(reservation)

    initial_points = tourist.gamification_points

    # Try to create a review with unverified reservation (should fail validation)
    review_data = {
        "title": "Great restaurant!",
        "description": "Had a wonderful time.",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )

    # Should fail because reservation is not verified
    assert response.status_code == 400
    assert "no está verificada" in response.json()["detail"]

    # Check that points didn't change
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


# ========== Combined Points Tests ==========

@pytest.mark.asyncio
async def test_full_flow_restaurant_reservation_and_review_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_past_reservation,
    db_session: AsyncSession,
):
    """Test the full flow: verify reservation (10 points) + create review (100 points) = 110 points."""
    restaurant = restaurant_with_past_reservation["restaurant"]
    reservation = restaurant_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]
    tourist_token = tourist_user["token"]

    # Verify initial points are 0
    assert tourist.gamification_points == 0

    # Step 1: Verify the reservation (should award 10 points)
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert response.status_code == 200

    await db_session.refresh(tourist)
    assert tourist.gamification_points == 10

    # Step 2: Create a review (should award 100 points)
    review_data = {
        "title": "Great restaurant!",
        "description": "Had a wonderful time.",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )
    assert response.status_code == 201

    # Check total points: 10 (verification) + 100 (review) = 110
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 110


@pytest.mark.asyncio
async def test_full_flow_tour_reservation_and_review_points(
    client: AsyncClient,
    owner_user,
    tourist_user,
    tour_with_past_reservation,
    db_session: AsyncSession,
):
    """Test the full flow: verify tour reservation (points based on price) + create review (100 points)."""
    tour = tour_with_past_reservation["tour"]
    reservation = tour_with_past_reservation["reservation"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]
    tourist_token = tourist_user["token"]

    # Verify initial points are 0
    assert tourist.gamification_points == 0

    # Calculate expected verification points
    verification_points = int(float(tour.price * reservation.attendees) * 10)

    # Step 1: Verify the reservation
    response = await client.post(
        f"/api/v1/tours/reservations/{tour.id}/{reservation.id}/verify",
        json={"verification_code": reservation.verification_code},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert response.status_code == 200

    await db_session.refresh(tourist)
    assert tourist.gamification_points == verification_points

    # Step 2: Create a review (should award 100 points)
    review_data = {
        "title": "Amazing tour!",
        "description": "Had a great experience.",
        "rating": 5,
        "tour_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )
    assert response.status_code == 201

    # Check total points: verification_points + 100 (review)
    await db_session.refresh(tourist)
    assert tourist.gamification_points == verification_points + 100


# ========== Gamification Points Usage Tests ==========

@pytest.mark.asyncio
async def test_restaurant_reservation_with_1500_points_discount(
    client: AsyncClient,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test restaurant reservation with 1500 points (10% discount)."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    # Give tourist enough points
    tourist.gamification_points = 2000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 1500,
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    if response.status_code != 201:
        print(f"Error: {response.status_code}")
        print(f"Response: {response.text}")
    
    assert response.status_code == 201, f"Expected 201, got {response.status_code}: {response.text}"
    data = response.json()
    assert data["message"] == "Reserva creada exitosamente"
    # Base price is 1.0, 10% discount = 0.9
    assert abs(data["total_price"] - 0.9) < 0.01
    
    # Check points were deducted
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 1500
    
    # Check final_price in database
    from sqlalchemy import select
    result = await db_session.execute(
        select(RestaurantReservation).where(
            RestaurantReservation.id == data["reservation_id"]
        )
    )
    reservation = result.scalar_one()
    assert float(reservation.final_price) == 0.9


@pytest.mark.asyncio
async def test_restaurant_reservation_with_2500_points_discount(
    client: AsyncClient,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test restaurant reservation with 2500 points (20% discount)."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 3000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 2500,
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base price is 1.0, 20% discount = 0.8
    assert data["total_price"] == 0.8
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 2500


@pytest.mark.asyncio
async def test_restaurant_reservation_with_3750_points_discount(
    client: AsyncClient,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test restaurant reservation with 3750 points (30% discount)."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 4000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 3750,
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base price is 1.0, 30% discount = 0.7
    assert data["total_price"] == 0.7
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 3750


@pytest.mark.asyncio
async def test_restaurant_reservation_without_points(
    client: AsyncClient,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test restaurant reservation without using points (null value)."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        # gamification_points_used is not provided (null)
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base price is 1.0, no discount
    assert data["total_price"] == 1.0
    
    # Points should not be deducted
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


@pytest.mark.asyncio
async def test_restaurant_reservation_insufficient_points(
    client: AsyncClient,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test restaurant reservation fails when tourist has insufficient points."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    # Give tourist less points than needed
    tourist.gamification_points = 1000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 1500,
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "suficientes puntos" in response.json()["detail"].lower()
    
    # Points should not be deducted
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 1000


@pytest.mark.asyncio
async def test_tour_reservation_with_1500_points_discount(
    client: AsyncClient,
    tourist_user,
    tour_with_slot,
    db_session: AsyncSession,
):
    """Test tour reservation with 1500 points (10% discount)."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 2000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    # Tour price is 29.99, attendees = 3, base = 89.97
    # 10% discount = 80.973
    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 3,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 1500,
    }
    
    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["message"] == "Reserva creada exitosamente"
    # Base: 29.99 * 3 = 89.97, 10% discount = 80.973
    assert abs(data["total_price"] - 80.973) < 0.01
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 1500
    
    # Check final_price in database
    from sqlalchemy import select
    result = await db_session.execute(
        select(TourReservation).where(
            TourReservation.id == data["reservation_id"]
        )
    )
    reservation = result.scalar_one()
    assert abs(float(reservation.final_price) - 80.973) < 0.01


@pytest.mark.asyncio
async def test_tour_reservation_with_2500_points_discount(
    client: AsyncClient,
    tourist_user,
    tour_with_slot,
    db_session: AsyncSession,
):
    """Test tour reservation with 2500 points (20% discount)."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 3000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 2500,
    }
    
    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base: 29.99 * 2 = 59.98, 20% discount = 47.984
    assert abs(data["total_price"] - 47.984) < 0.01
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 2500


@pytest.mark.asyncio
async def test_tour_reservation_with_3750_points_discount(
    client: AsyncClient,
    tourist_user,
    tour_with_slot,
    db_session: AsyncSession,
):
    """Test tour reservation with 3750 points (30% discount)."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 4000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 1,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 3750,
    }
    
    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base: 29.99 * 1 = 29.99, 30% discount = 20.993
    assert abs(data["total_price"] - 20.993) < 0.01
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points - 3750


@pytest.mark.asyncio
async def test_tour_reservation_without_points(
    client: AsyncClient,
    tourist_user,
    tour_with_slot,
    db_session: AsyncSession,
):
    """Test tour reservation without using points."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    initial_points = tourist.gamification_points
    
    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        # gamification_points_used is not provided
    }
    
    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 201
    data = response.json()
    # Base: 29.99 * 2 = 59.98, no discount
    assert abs(data["total_price"] - 59.98) < 0.01
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == initial_points


@pytest.mark.asyncio
async def test_tour_reservation_insufficient_points(
    client: AsyncClient,
    tourist_user,
    tour_with_slot,
    db_session: AsyncSession,
):
    """Test tour reservation fails when tourist has insufficient points."""
    tour = tour_with_slot["tour"]
    tourist = tourist_user["tourist"]
    token = tourist_user["token"]
    
    tourist.gamification_points = 1000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    reservation_data = {
        "tour_id": tour.id,
        "reservation_date": "2025-12-15",
        "reservation_time": "10:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 2500,
    }
    
    response = await client.post(
        "/api/v1/tours/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 400
    assert "suficientes puntos" in response.json()["detail"].lower()
    
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 1000


@pytest.mark.asyncio
async def test_verification_uses_final_price_with_discount(
    client: AsyncClient,
    owner_user,
    tourist_user,
    restaurant_with_slot,
    db_session: AsyncSession,
):
    """Test that verification awards points based on final_price (with discount applied)."""
    restaurant = restaurant_with_slot["restaurant"]
    tourist = tourist_user["tourist"]
    owner_token = owner_user["token"]
    tourist_token = tourist_user["token"]
    
    # Give tourist points and create reservation with discount
    tourist.gamification_points = 2000
    await db_session.commit()
    await db_session.refresh(tourist)
    
    # Create reservation with 1500 points (10% discount)
    reservation_data = {
        "restaurant_id": restaurant.id,
        "reservation_date": str(date.today() - timedelta(days=1)),  # Past date
        "reservation_time": "19:00:00",
        "attendees": 2,
        "first_name": "John",
        "last_name": "Doe",
        "email": "john.doe@example.com",
        "phone": "+1234567890",
        "gamification_points_used": 1500,
    }
    
    response = await client.post(
        "/api/v1/restaurants/reservations",
        json=reservation_data,
        headers={"Authorization": f"Bearer {tourist_token}"},
    )
    
    assert response.status_code == 201
    reservation_id = response.json()["reservation_id"]
    verification_code = response.json()["verification_code"]
    
    # Check points were deducted (2000 - 1500 = 500)
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 500
    
    # Verify the reservation
    response = await client.post(
        f"/api/v1/restaurants/reservations/{restaurant.id}/{reservation_id}/verify",
        json={"verification_code": verification_code},
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    
    assert response.status_code == 200
    
    # Points should be awarded based on final_price (0.9), not base price (1.0)
    # 0.9 * 10 = 9 points
    await db_session.refresh(tourist)
    assert tourist.gamification_points == 500 + 9  # 500 + 9 = 509

