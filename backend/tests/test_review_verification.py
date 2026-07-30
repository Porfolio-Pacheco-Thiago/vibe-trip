"""Comprehensive tests for review verification system."""

import pytest
import pytest_asyncio
from datetime import date, time, timedelta
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from decimal import Decimal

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
async def tourist_with_token(db_session: AsyncSession):
    """Create a tourist and return tourist object with auth token."""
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
async def owner_with_token(db_session: AsyncSession):
    """Create an owner and return owner object with auth token."""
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
async def restaurant(owner_with_token, db_session: AsyncSession):
    """Create a test restaurant."""
    owner = owner_with_token["owner"]
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Test Restaurant",
        description="A great place to eat",
        capacity=50,
        contact_email="restaurant@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Near Palermo",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    return restaurant


@pytest_asyncio.fixture
async def tours_agency(owner_with_token, db_session: AsyncSession):
    """Create a tours agency."""
    owner = owner_with_token["owner"]
    agency = ToursAgency(
        owner_id=owner.id,
        title="Test Tours Agency",
        description="Adventure tours",
        contact_email="agency@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Centro",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(agency)
    await db_session.commit()
    await db_session.refresh(agency)
    return agency


@pytest_asyncio.fixture
async def tour(tours_agency, db_session: AsyncSession):
    """Create a test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="City Walking Tour",
        description="Explore the city",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Historical center",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    return tour


# ========== Reservation Requirement Tests ==========

@pytest.mark.asyncio
async def test_create_restaurant_review_without_reservation_succeeds_as_unverified(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
):
    """Test that creating a restaurant review WITHOUT a reservation succeeds but is unverified."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
        # No reservation_id provided
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["is_verified"] is False
    assert data["rating"] == 5


@pytest.mark.asyncio
async def test_create_tour_review_without_reservation_succeeds_as_unverified(
    client: AsyncClient,
    tourist_with_token,
    tour,
):
    """Test that creating a tour review WITHOUT a reservation succeeds but is unverified."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Great tour!",
        "description": "The tour was amazing.",
        "rating": 5,
        # No reservation_id provided
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["is_verified"] is False
    assert data["rating"] == 5


# ========== Verification Based on Date Tests ==========

@pytest.mark.asyncio
async def test_past_reservation_creates_verified_review(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that a past reservation creates a verified review."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create a past reservation verified by owner
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=yesterday,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        verificated=True,  # Owner confirmed attendance
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["is_verified"] is True
    assert data["rating"] == 5

    # Check restaurant scores
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 1
    assert restaurant.unverified_reviews_count == 0
    assert restaurant.verified_score == 5.0
    assert restaurant.total_score == 5.0


@pytest.mark.asyncio
async def test_future_reservation_creates_unverified_review(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that a future reservation that is not verified cannot be used for reviews."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create a future reservation
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=tomorrow,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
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

    review_data = {
        "title": "Can't wait!",
        "description": "Looking forward to this visit.",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "La reserva no está verificada" in response.json()["detail"]

    # Ensure no review counters change
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 0
    assert restaurant.unverified_reviews_count == 0
    assert restaurant.verified_score is None
    assert restaurant.total_score is None


# ========== Multiple Reviews Per Tourist Tests ==========

@pytest.mark.asyncio
async def test_multiple_reviews_with_different_reservations(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that a tourist can create multiple reviews with different reservations."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create 3 past reservations verified by owner
    yesterday = date.today() - timedelta(days=1)
    two_days_ago = date.today() - timedelta(days=2)
    three_days_ago = date.today() - timedelta(days=3)

    reservations = []
    for day in [yesterday, two_days_ago, three_days_ago]:
        code = await generate_test_verification_code(db_session)
        reservation = RestaurantReservation(
            user_id=tourist.id,
            restaurant_id=restaurant.id,
            reservation_date=day,
            reservation_time=time(12, 0, 0),
            reservation_duration=60,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="+1234567890",
            verification_code=code,
            verificated=True,  # Owner confirmed attendance
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()
    for r in reservations:
        await db_session.refresh(r)

    # Create 3 reviews with different reservations
    ratings = [5, 4, 3]
    for i, (reservation, rating) in enumerate(zip(reservations, ratings)):
        review_data = {
            "title": f"Review {i+1}",
            "description": f"This is my review number {i+1}",
            "rating": rating,
            "restaurant_reservation_id": reservation.id,
        }

        response = await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {token}"},
        )

        assert response.status_code == 201
        data = response.json()
        assert data["is_verified"] is True
        assert data["rating"] == rating

    # Check restaurant scores
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 3
    assert restaurant.unverified_reviews_count == 0
    # Average of 5, 4, 3 = 4.0
    assert restaurant.verified_score == 4.0
    assert restaurant.total_score == 4.0


@pytest.mark.asyncio
async def test_one_review_per_reservation_constraint(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that only ONE review per reservation is allowed."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create one reservation
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=yesterday,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        verificated=True,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)

    # Create first review
    review_data = {
        "title": "First review",
        "description": "My first review",
        "rating": 5,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 201

    # Try to create second review with same reservation
    review_data2 = {
        "title": "Second review",
        "description": "Trying again",
        "rating": 4,
        "restaurant_reservation_id": reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data2,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 409
    assert "Ya existe una reseña para esta reserva" in response.json()["detail"]


# ========== Summary Endpoint Tests ==========

@pytest.mark.asyncio
async def test_restaurant_reviews_summary(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test restaurant reviews summary endpoint."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create 2 past reservations (verified)
    yesterday = date.today() - timedelta(days=1)
    two_days_ago = date.today() - timedelta(days=2)

    reservations = []
    for day in [yesterday, two_days_ago]:
        code = await generate_test_verification_code(db_session)
        reservation = RestaurantReservation(
            user_id=tourist.id,
            restaurant_id=restaurant.id,
            reservation_date=day,
            reservation_time=time(12, 0, 0),
            reservation_duration=60,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="+1234567890",
            verification_code=code,
            verificated=True,  # Owner confirmed attendance for past reservations
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()
    for r in reservations:
        await db_session.refresh(r)

    # Create 2 verified reviews (ratings 5, 4)
    ratings = [5, 4]
    for reservation, rating in zip(reservations, ratings):
        review_data = {
            "title": f"Review {rating}",
            "description": f"Rating: {rating}",
            "rating": rating,
            "restaurant_reservation_id": reservation.id,
        }

        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {token}"},
        )

    # Create 1 unverified review without reservation
    unverified_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json={
            "title": "Unverified",
            "description": "Left without reservation",
            "rating": 3,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert unverified_response.status_code == 201

    # Get summary
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews/summary")

    assert response.status_code == 200
    data = response.json()

    # Verified average: (5 + 4) / 2 = 4.5
    assert data["verified_average_rating"] == 4.5
    # Unverified average: 3 / 1 = 3.0 (review without reservation)
    assert data["unverified_average_rating"] == 3.0
    assert data["verified_reviews_count"] == 2
    assert data["unverified_reviews_count"] == 1
    assert data["total_reviews_count"] == 3


@pytest.mark.asyncio
async def test_tour_reviews_summary(
    client: AsyncClient,
    tourist_with_token,
    tour,
    db_session: AsyncSession,
):
    """Test tour reviews summary endpoint."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create 3 past reservations (all verified by owner)
    days = [
        date.today() - timedelta(days=1),
        date.today() - timedelta(days=2),
        date.today() - timedelta(days=3),
    ]

    reservations = []
    for day in days:
        code = await generate_test_verification_code(db_session)
        reservation = TourReservation(
            tourist_id=tourist.id,
            tour_id=tour.id,
            reservation_date=day,
            reservation_time=time(10, 0, 0),
            reservation_duration=60,
            attendees=3,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="+1234567890",
            verification_code=code,
            verificated=True,  # Owner confirmed attendance
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()
    for r in reservations:
        await db_session.refresh(r)

    # Create 3 reviews: all verified with ratings 5, 5, 4
    ratings = [5, 5, 4]
    for reservation, rating in zip(reservations, ratings):
        review_data = {
            "title": f"Review {rating}",
            "description": f"Rating: {rating}",
            "rating": rating,
            "tour_reservation_id": reservation.id,
        }

        await client.post(
            f"/api/v1/tours/{tour.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {token}"},
        )

    # Get summary
    response = await client.get(f"/api/v1/tours/{tour.id}/reviews/summary")

    assert response.status_code == 200
    data = response.json()

    # Verified average: (5 + 5 + 4) / 3 = 4.666...
    assert abs(data["verified_average_rating"] - 4.666666666666667) < 0.001
    # Unverified average: None (all reviews are verified)
    assert data["unverified_average_rating"] is None
    assert data["verified_reviews_count"] == 3
    assert data["unverified_reviews_count"] == 0
    assert data["total_reviews_count"] == 3


# ========== Filtering Tests ==========

@pytest.mark.asyncio
async def test_filter_verified_only_reviews(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test filtering reviews to show only verified ones."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create 2 past reservations that can produce verified reviews
    days = [
        date.today() - timedelta(days=1),
        date.today() - timedelta(days=2),
    ]

    reservations = []
    for day in days:
        code = await generate_test_verification_code(db_session)
        reservation = RestaurantReservation(
            user_id=tourist.id,
            restaurant_id=restaurant.id,
            reservation_date=day,
            reservation_time=time(12, 0, 0),
            reservation_duration=60,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="+1234567890",
            verification_code=code,
            verificated=True,
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()
    for r in reservations:
        await db_session.refresh(r)

    # Create 2 verified reviews
    for i, reservation in enumerate(reservations):
        review_data = {
            "title": f"Review {i+1}",
            "description": f"Review number {i+1}",
            "rating": 5,
            "restaurant_reservation_id": reservation.id,
        }

        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {token}"},
        )

    # Create 2 unverified reviews without reservations
    for i in range(2):
        await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json={
                "title": f"Walk-in Review {i+1}",
                "description": "No reservation provided",
                "rating": 4,
            },
            headers={"Authorization": f"Bearer {token}"},
        )

    # Get all reviews
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews")
    assert response.status_code == 200
    all_reviews = response.json()
    assert len(all_reviews) == 4

    # Get only verified reviews
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews?verified_only=true"
    )
    assert response.status_code == 200
    verified_reviews = response.json()
    assert len(verified_reviews) == 2

    # Check that all returned reviews are verified
    for review in verified_reviews:
        assert review["is_verified"] is True


# ========== Score Update Tests ==========

@pytest.mark.asyncio
async def test_score_update_on_review_deletion(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that deleting a review updates scores correctly."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create 2 past reservations verified by owner
    yesterday = date.today() - timedelta(days=1)
    two_days_ago = date.today() - timedelta(days=2)

    reservations = []
    for day in [yesterday, two_days_ago]:
        code = await generate_test_verification_code(db_session)
        reservation = RestaurantReservation(
            user_id=tourist.id,
            restaurant_id=restaurant.id,
            reservation_date=day,
            reservation_time=time(12, 0, 0),
            reservation_duration=60,
            attendees=2,
            first_name="Test",
            last_name="Tourist",
            email="tourist@example.com",
            phone="+1234567890",
            verification_code=code,
            verificated=True,  # Owner confirmed attendance
        )
        db_session.add(reservation)
        reservations.append(reservation)

    await db_session.commit()
    for r in reservations:
        await db_session.refresh(r)

    # Create 2 reviews with ratings 5 and 3
    review_ids = []
    for reservation, rating in zip(reservations, [5, 3]):
        review_data = {
            "title": f"Review {rating}",
            "description": f"Rating: {rating}",
            "rating": rating,
            "restaurant_reservation_id": reservation.id,
        }

        response = await client.post(
            f"/api/v1/restaurants/{restaurant.id}/reviews",
            json=review_data,
            headers={"Authorization": f"Bearer {token}"},
        )
        review_ids.append(response.json()["id"])

    # Check initial scores: (5 + 3) / 2 = 4.0
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 2
    assert restaurant.verified_score == 4.0

    # Delete the review with rating 3
    response = await client.delete(
        f"/api/v1/reviews/{review_ids[1]}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # Check updated scores: only 5 remains
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 1
    assert restaurant.verified_score == 5.0


@pytest.mark.asyncio
async def test_no_reviews_returns_null_scores(
    client: AsyncClient,
    restaurant,
):
    """Test that a restaurant with no reviews has null scores."""
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews/summary")

    assert response.status_code == 200
    data = response.json()

    assert data["verified_average_rating"] is None
    assert data["unverified_average_rating"] is None
    assert data["verified_reviews_count"] == 0
    assert data["unverified_reviews_count"] == 0
    assert data["total_reviews_count"] == 0
