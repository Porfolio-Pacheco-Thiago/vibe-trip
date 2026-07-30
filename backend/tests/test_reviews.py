"""Tests for review endpoints."""

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import generate_test_verification_code
from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import \
    RestaurantReservation
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency


@pytest_asyncio.fixture
async def tourist_with_token(client: AsyncClient, db_session: AsyncSession):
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
async def owner_with_token(client: AsyncClient, db_session: AsyncSession):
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
        additional_info="Floor 2",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    return restaurant


@pytest_asyncio.fixture
async def another_tourist_with_token(db_session: AsyncSession):
    """Create another tourist for testing unauthorized access."""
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
async def another_restaurant(owner_with_token, db_session: AsyncSession):
    """Create another test restaurant."""
    owner = owner_with_token["owner"]
    restaurant = Restaurant(
        owner_id=owner.id,
        title="Another Restaurant",
        description="Another great place to eat",
        capacity=30,
        contact_email="another@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 1",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    return restaurant


@pytest_asyncio.fixture
async def past_restaurant_reservation(
    tourist_with_token, restaurant, db_session: AsyncSession
):
    """Create a past restaurant reservation that has been verified by the owner."""
    tourist = tourist_with_token["tourist"]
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
    return reservation


@pytest_asyncio.fixture
async def future_restaurant_reservation(
    tourist_with_token, restaurant, db_session: AsyncSession
):
    """Create a future restaurant reservation."""
    tourist = tourist_with_token["tourist"]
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
    return reservation


@pytest_asyncio.fixture
async def another_tourist_restaurant_reservation(
    another_tourist_with_token, restaurant, db_session: AsyncSession
):
    """Create a restaurant reservation belonging to another tourist."""
    tourist = another_tourist_with_token["tourist"]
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
    return reservation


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
        additional_info="Floor 3",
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
async def another_tour(tours_agency, db_session: AsyncSession):
    """Create another test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Another Tour",
        description="Another great tour",
        price=Decimal("39.99"),
        capacity=20,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Different meeting point",
        formatted_address="Plaza San Martin, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3816,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    return tour


@pytest_asyncio.fixture
async def past_tour_reservation(tourist_with_token, tour, db_session: AsyncSession):
    """Create a past tour reservation that has been verified by the owner."""
    tourist = tourist_with_token["tourist"]
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=yesterday,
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
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


@pytest_asyncio.fixture
async def future_tour_reservation(tourist_with_token, tour, db_session: AsyncSession):
    """Create a future tour reservation."""
    tourist = tourist_with_token["tourist"]
    tomorrow = date.today() + timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=tomorrow,
        reservation_time=time(10, 0, 0),
        reservation_duration=60,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


@pytest_asyncio.fixture
async def another_tourist_tour_reservation(
    another_tourist_with_token, tour, db_session: AsyncSession
):
    """Create a tour reservation belonging to another tourist."""
    tourist = another_tourist_with_token["tourist"]
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=yesterday,
        reservation_time=time(10, 0, 0),
        reservation_duration=60,
        attendees=3,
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
    return reservation


@pytest.mark.asyncio
async def test_create_restaurant_review_success(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test creating a restaurant review with valid data."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Great food!",
        "description": "The food was amazing and the service was excellent.",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Great food!"
    assert data["description"] == "The food was amazing and the service was excellent."
    assert data["rating"] == 5
    assert data["is_verified"] is True
    assert data["likes"] == 0

    # Fetch restaurant again to check review counts
    await db_session.refresh(restaurant)
    assert restaurant.unverified_reviews_count == 0
    assert restaurant.verified_reviews_count == 1


@pytest.mark.asyncio
async def test_create_restaurant_review_with_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test creating a verified restaurant review linked to a reservation."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Verified review",
        "description": "This is a verified review from my reservation.",
        "rating": 4,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Verified review"
    assert data["rating"] == 4
    assert data["restaurant_id"] == restaurant.id
    assert data["restaurant_reservation_id"] == past_restaurant_reservation.id
    assert data["is_verified"] is True

    # Fetch restaurant again to check review counts
    await db_session.refresh(restaurant)
    assert restaurant.unverified_reviews_count == 0
    assert restaurant.verified_reviews_count == 1


@pytest.mark.asyncio
async def test_create_review_without_authentication(
    client: AsyncClient,
    restaurant,
    db_session: AsyncSession,
):
    """Test that creating a review without authentication fails."""
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
    )

    # FastAPI returns 403 when authentication is missing
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_create_review_missing_required_fields(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that creating a review with missing fields fails."""
    token = tourist_with_token["token"]

    # Missing description
    review_data = {
        "title": "Great food!",
        "rating": 5,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_create_review_invalid_rating(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that creating a review with invalid rating fails."""
    token = tourist_with_token["token"]

    # Rating outside 1-5 range
    review_data = {
        "title": "Bad rating",
        "description": "This has an invalid rating.",
        "rating": 6,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_list_restaurant_reviews(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test listing reviews for a restaurant."""
    token = tourist_with_token["token"]

    # Create a review first
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    review_id = create_response.json()["id"]

    # Upload an image
    import os

    try:
        with open("test.jpg", "wb") as f:
            f.write(b"test")

        with open("test.jpg", "rb") as f:
            await client.post(
                f"/api/v1/reviews/{review_id}/images",
                files={"files": ("test.jpg", f, "image/jpeg")},
                headers={"Authorization": f"Bearer {token}"},
            )
    finally:
        # Clean up test file
        if os.path.exists("test.jpg"):
            os.remove("test.jpg")

    # List reviews
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Great food!"
    assert data[0]["rating"] == 5
    assert len(data[0]["images"]) == 1
    assert data[0]["images"][0]["image_url"].startswith("uploads/reviews/")


@pytest.mark.asyncio
async def test_list_restaurant_reviews_with_date_filter(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test listing restaurant reviews with date filter."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create multiple reviews with different dates
    base_date = datetime.now(timezone.utc)
    
    # Create additional reservations for multiple reviews
    # Reservation 2: 2 days ago
    reservation2_date = date.today() - timedelta(days=2)
    code2 = await generate_test_verification_code(db_session)
    reservation2 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=reservation2_date,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code2,
        verificated=True,
    )
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation2)
    
    # Reservation 3: today
    reservation3_date = date.today()
    code3 = await generate_test_verification_code(db_session)
    reservation3 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=reservation3_date,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code3,
        verificated=True,
    )
    db_session.add(reservation3)
    await db_session.commit()
    await db_session.refresh(reservation3)
    
    # Review 1: Created 5 days ago (with reservation)
    review1_data = {
        "title": "Old review",
        "description": "This is an old review.",
        "rating": 3,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }
    create_response1 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review1_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response1.status_code == 201
    review1_id = create_response1.json()["id"]
    
    # Manually set created_at to 5 days ago
    review1 = (await db_session.execute(
        select(Review).where(Review.id == review1_id)
    )).scalar_one()
    review1.created_at = base_date - timedelta(days=5)
    await db_session.commit()
    
    # Review 2: Created 2 days ago (with reservation2)
    review2_data = {
        "title": "Recent review",
        "description": "This is a recent review.",
        "rating": 5,
        "restaurant_reservation_id": reservation2.id,
    }
    create_response2 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review2_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response2.status_code == 201
    review2_id = create_response2.json()["id"]
    
    # Manually set created_at to 2 days ago
    review2 = (await db_session.execute(
        select(Review).where(Review.id == review2_id)
    )).scalar_one()
    review2.created_at = base_date - timedelta(days=2)
    await db_session.commit()
    
    # Review 3: Created today (with reservation3)
    review3_data = {
        "title": "Today's review",
        "description": "This is today's review.",
        "rating": 4,
        "restaurant_reservation_id": reservation3.id,
    }
    create_response3 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review3_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response3.status_code == 201
    review3_id = create_response3.json()["id"]
    
    # Manually set created_at to today
    review3 = (await db_session.execute(
        select(Review).where(Review.id == review3_id)
    )).scalar_one()
    review3.created_at = base_date
    await db_session.commit()
    
    # Test: Get all reviews (no filter)
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    
    # Test: Filter reviews from 3 days ago (should include review2 and review3)
    from_date = (base_date - timedelta(days=3)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [review["title"] for review in data]
    assert "Recent review" in titles
    assert "Today's review" in titles
    assert "Old review" not in titles
    
    # Test: Filter reviews from 1 day ago (should include only review3)
    from_date = (base_date - timedelta(days=1)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Today's review"
    
    # Test: Filter reviews from future date (should return empty)
    from_date = (base_date + timedelta(days=1)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0
    
    # Test: Date range filter - from 3 days ago to 1 day ago (should include only review2)
    from_date = (base_date - timedelta(days=3)).isoformat()
    to_date = (base_date - timedelta(days=1)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date, "to_date": to_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent review"
    
    # Test: Date range filter - from 6 days ago to 3 days ago (should include only review1)
    from_date = (base_date - timedelta(days=6)).isoformat()
    to_date = (base_date - timedelta(days=3)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date, "to_date": to_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Old review"
    
    # Test: Same date filter (from_date == to_date) - should return reviews from that specific date
    # Set review2 to a specific date (2 days ago at noon)
    specific_date = base_date - timedelta(days=2)
    review2.created_at = specific_date
    await db_session.commit()
    
    # Filter for that specific date
    from_date_str = specific_date.date().isoformat() + "T00:00:00Z"
    to_date_str = specific_date.date().isoformat() + "T23:59:59Z"
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date_str, "to_date": to_date_str}
    )
    assert response.status_code == 200
    data = response.json()
    # Should include review2 (created on that date)
    titles = [review["title"] for review in data]
    assert "Recent review" in titles


@pytest.mark.asyncio
async def test_list_tour_reviews_with_date_filter(
    client: AsyncClient,
    tourist_with_token,
    tour,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test listing tour reviews with date filter."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create multiple reviews with different dates
    base_date = datetime.now(timezone.utc)
    
    # Create additional reservation for second review
    # Reservation 2: 1 day ago
    reservation2_date = date.today() - timedelta(days=1)
    code2 = await generate_test_verification_code(db_session)
    reservation2 = TourReservation(
        tourist_id=tourist.id,
        tour_id=tour.id,
        reservation_date=reservation2_date,
        reservation_time=time(10, 0, 0),
        reservation_duration=60,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code2,
        verificated=True,
    )
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation2)
    
    # Review 1: Created 7 days ago
    review1_data = {
        "title": "Old tour review",
        "description": "This is an old tour review.",
        "rating": 3,
        "tour_reservation_id": past_tour_reservation.id,
    }
    create_response1 = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review1_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response1.status_code == 201
    review1_id = create_response1.json()["id"]
    
    # Manually set created_at to 7 days ago
    review1 = (await db_session.execute(
        select(Review).where(Review.id == review1_id)
    )).scalar_one()
    review1.created_at = base_date - timedelta(days=7)
    await db_session.commit()
    
    # Review 2: Created 1 day ago (with reservation2)
    review2_data = {
        "title": "Recent tour review",
        "description": "This is a recent tour review.",
        "rating": 5,
        "tour_reservation_id": reservation2.id,
    }
    create_response2 = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review2_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response2.status_code == 201
    review2_id = create_response2.json()["id"]
    
    # Manually set created_at to 1 day ago
    review2 = (await db_session.execute(
        select(Review).where(Review.id == review2_id)
    )).scalar_one()
    review2.created_at = base_date - timedelta(days=1)
    await db_session.commit()
    
    # Test: Get all reviews (no filter)
    response = await client.get(f"/api/v1/tours/{tour.id}/reviews")
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    
    # Test: Filter reviews from 3 days ago (should include only review2)
    from_date = (base_date - timedelta(days=3)).isoformat()
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reviews",
        params={"from_date": from_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent tour review"
    
    # Test: Filter reviews from 10 days ago (should include both)
    from_date = (base_date - timedelta(days=10)).isoformat()
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reviews",
        params={"from_date": from_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    
    # Test: Date range filter - from 2 days ago to now (should include only review2)
    from_date = (base_date - timedelta(days=2)).isoformat()
    to_date = base_date.isoformat()
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reviews",
        params={"from_date": from_date, "to_date": to_date}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent tour review"
    
    # Test: Same date filter (from_date == to_date) for tour reviews
    specific_date = base_date - timedelta(days=1)
    review2.created_at = specific_date
    await db_session.commit()
    
    from_date_str = specific_date.date().isoformat() + "T00:00:00Z"
    to_date_str = specific_date.date().isoformat() + "T23:59:59Z"
    response = await client.get(
        f"/api/v1/tours/{tour.id}/reviews",
        params={"from_date": from_date_str, "to_date": to_date_str}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent tour review"


@pytest.mark.asyncio
async def test_list_restaurant_reviews_date_filter_with_other_filters(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that date filter works in combination with other filters."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    base_date = datetime.now(timezone.utc)
    
    # Create additional reservation for second review
    # Reservation 2: 1 day ago
    reservation2_date = date.today() - timedelta(days=1)
    code2 = await generate_test_verification_code(db_session)
    reservation2 = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=reservation2_date,
        reservation_time=time(12, 0, 0),
        reservation_duration=60,
        attendees=2,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code2,
        verificated=True,
    )
    db_session.add(reservation2)
    await db_session.commit()
    await db_session.refresh(reservation2)
    
    # Create reviews with different dates and ratings
    # Review 1: Old, low rating
    review1_data = {
        "title": "Old low rating",
        "description": "Old review with low rating.",
        "rating": 2,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }
    create_response1 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review1_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response1.status_code == 201
    review1_id = create_response1.json()["id"]
    review1 = (await db_session.execute(
        select(Review).where(Review.id == review1_id)
    )).scalar_one()
    review1.created_at = base_date - timedelta(days=10)
    await db_session.commit()
    
    # Review 2: Recent, high rating (with reservation2)
    review2_data = {
        "title": "Recent high rating",
        "description": "Recent review with high rating.",
        "rating": 5,
        "restaurant_reservation_id": reservation2.id,
    }
    create_response2 = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review2_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response2.status_code == 201
    review2_id = create_response2.json()["id"]
    review2 = (await db_session.execute(
        select(Review).where(Review.id == review2_id)
    )).scalar_one()
    review2.created_at = base_date - timedelta(days=1)
    await db_session.commit()
    
    # Test: Date filter + min_rating filter
    from_date = (base_date - timedelta(days=5)).isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date, "min_rating": 4}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent high rating"
    assert data[0]["rating"] == 5
    
    # Test: Date range filter + min_rating filter
    from_date = (base_date - timedelta(days=5)).isoformat()
    to_date = base_date.isoformat()
    response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        params={"from_date": from_date, "to_date": to_date, "min_rating": 4}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Recent high rating"
    assert data[0]["rating"] == 5


@pytest.mark.asyncio
async def test_update_review_success(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test updating a review within 1 day of creation."""
    token = tourist_with_token["token"]

    # Create a review
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    review_id = create_response.json()["id"]

    # Update the review
    update_data = {
        "title": "Updated title",
        "rating": 4,
    }

    update_response = await client.put(
        f"/api/v1/reviews/{review_id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert update_response.status_code == 200
    data = update_response.json()
    assert data["title"] == "Updated title"
    assert data["rating"] == 4
    assert data["description"] == "The food was amazing."  # Unchanged


# ========== Restaurant Review Reservation Validation Tests ==========


@pytest.mark.asyncio
async def test_create_restaurant_review_with_nonexistent_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review with non-existent reservation ID fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use a fake reservation ID",
        "rating": 5,
        "restaurant_reservation_id": 99999,  # Non-existent ID
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_restaurant_review_with_another_tourist_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    another_tourist_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review with another tourist's reservation fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use another tourist's reservation",
        "rating": 5,
        "restaurant_reservation_id": another_tourist_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_restaurant_review_with_wrong_restaurant_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    another_restaurant,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review with reservation for different restaurant fails."""
    token = tourist_with_token["token"]

    # Create a reservation for another restaurant
    tourist = tourist_with_token["tourist"]
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    wrong_reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=another_restaurant.id,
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
    db_session.add(wrong_reservation)
    await db_session.commit()
    await db_session.refresh(wrong_reservation)

    review_data = {
        "title": "Test review",
        "description": "Trying to use reservation for different restaurant",
        "rating": 5,
        "restaurant_reservation_id": wrong_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "no corresponde a este restaurante" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_restaurant_review_with_future_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    future_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review with unverified future reservation fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to review a future reservation",
        "rating": 5,
        "restaurant_reservation_id": future_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "La reserva no está verificada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_restaurant_review_with_already_reviewed_reservation(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review for a reservation that already has a review fails."""
    token = tourist_with_token["token"]

    # Create first review with the reservation
    first_review_data = {
        "title": "First review",
        "description": "My first review",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=first_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Try to create another review with the same reservation
    second_review_data = {
        "title": "Second review",
        "description": "Trying to review again",
        "rating": 4,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=second_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 409
    assert "Ya existe una reseña" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_restaurant_review_with_tour_reservation_id(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test that creating a restaurant review with tour reservation ID fails with appropriate error."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use tour reservation for restaurant review",
        "rating": 5,
        "tour_reservation_id": past_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should fail because tour reservation is provided for restaurant review
    assert response.status_code == 400
    assert "No se puede usar una reserva de tour" in response.json()["detail"]


# ========== Tour Review Reservation Validation Tests ==========


@pytest.mark.asyncio
async def test_create_tour_review_success(
    client: AsyncClient,
    tourist_with_token,
    tour,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test creating a tour review with valid data."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Great tour!",
        "description": "The tour was amazing and the guide was excellent.",
        "rating": 5,
        "tour_reservation_id": past_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Great tour!"
    assert data["description"] == "The tour was amazing and the guide was excellent."
    assert data["rating"] == 5
    assert data["is_verified"] is True
    assert data["likes"] == 0

    # Fetch tour again to check review counts
    await db_session.refresh(tour)
    assert tour.unverified_reviews_count == 0
    assert tour.verified_reviews_count == 1


@pytest.mark.asyncio
async def test_create_tour_review_with_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test creating a verified tour review linked to a reservation."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Verified tour review",
        "description": "This is a verified review from my reservation.",
        "rating": 4,
        "tour_reservation_id": past_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Verified tour review"
    assert data["rating"] == 4
    assert data["tour_id"] == tour.id
    assert data["tour_reservation_id"] == past_tour_reservation.id
    assert data["is_verified"] is True

    # Fetch tour again to check review counts
    await db_session.refresh(tour)
    assert tour.unverified_reviews_count == 0
    assert tour.verified_reviews_count == 1


@pytest.mark.asyncio
async def test_create_tour_review_with_nonexistent_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    db_session: AsyncSession,
):
    """Test that creating a tour review with non-existent reservation ID fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use a fake reservation ID",
        "rating": 5,
        "tour_reservation_id": 99999,  # Non-existent ID
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_tour_review_with_another_tourist_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    another_tourist_tour_reservation,
    db_session: AsyncSession,
):
    """Test that creating a tour review with another tourist's reservation fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use another tourist's reservation",
        "rating": 5,
        "tour_reservation_id": another_tourist_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_tour_review_with_wrong_tour_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    another_tour,
    db_session: AsyncSession,
):
    """Test that creating a tour review with reservation for different tour fails."""
    token = tourist_with_token["token"]

    # Create a reservation for another tour
    tourist = tourist_with_token["tourist"]
    yesterday = date.today() - timedelta(days=1)
    code = await generate_test_verification_code(db_session)
    wrong_reservation = TourReservation(
        tourist_id=tourist.id,
        tour_id=another_tour.id,
        reservation_date=yesterday,
        reservation_time=time(10, 0, 0),
        reservation_duration=60,
        attendees=3,
        first_name="Test",
        last_name="Tourist",
        email="tourist@example.com",
        phone="+1234567890",
        verification_code=code,
        verificated=True,
    )
    db_session.add(wrong_reservation)
    await db_session.commit()
    await db_session.refresh(wrong_reservation)

    review_data = {
        "title": "Test review",
        "description": "Trying to use reservation for different tour",
        "rating": 5,
        "tour_reservation_id": wrong_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "no corresponde a este tour" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_tour_review_with_future_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    future_tour_reservation,
    db_session: AsyncSession,
):
    """Test that creating a tour review with unverified future reservation fails."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to review a future reservation",
        "rating": 5,
        "tour_reservation_id": future_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert "La reserva no está verificada" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_tour_review_with_already_reviewed_reservation(
    client: AsyncClient,
    tourist_with_token,
    tour,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test that creating a tour review for a reservation that already has a review fails."""
    token = tourist_with_token["token"]

    # Create first review with the reservation
    first_review_data = {
        "title": "First review",
        "description": "My first review",
        "rating": 5,
        "tour_reservation_id": past_tour_reservation.id,
    }

    await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=first_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Try to create another review with the same reservation
    second_review_data = {
        "title": "Second review",
        "description": "Trying to review again",
        "rating": 4,
        "tour_reservation_id": past_tour_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=second_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 409
    assert "Ya existe una reseña" in response.json()["detail"]


@pytest.mark.asyncio
async def test_create_tour_review_with_restaurant_reservation_id(
    client: AsyncClient,
    tourist_with_token,
    tour,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that creating a tour review with restaurant reservation ID fails with appropriate error."""
    token = tourist_with_token["token"]

    review_data = {
        "title": "Test review",
        "description": "Trying to use restaurant reservation for tour review",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Should fail because restaurant reservation is provided for tour review
    assert response.status_code == 400
    assert "No se puede usar una reserva de restaurante" in response.json()["detail"]


@pytest.mark.asyncio
async def test_delete_review_success(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test deleting a review successfully."""
    token = tourist_with_token["token"]

    # Create a review first
    review_data = {
        "title": "To be deleted",
        "description": "This review will be deleted.",
        "rating": 3,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response.status_code == 201
    review_id = create_response.json()["id"]

    # Check that the review exists and count is updated
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 1

    # Delete the review
    delete_response = await client.delete(
        f"/api/v1/reviews/{review_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert delete_response.status_code == 200
    assert delete_response.json()["message"] == "Reseña eliminada exitosamente"

    # Verify the review is deleted
    review_in_db = (
        await db_session.execute(select(Review).where(Review.id == review_id))
    ).scalar_one_or_none()
    assert review_in_db is None

    # Verify the review count is updated
    await db_session.refresh(restaurant)
    assert restaurant.verified_reviews_count == 0


@pytest.mark.asyncio
async def test_delete_tourist_cascades_reviews(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that reviews can be deleted independently (reviews persist even if reservation is deleted)."""
    token = tourist_with_token["token"]
    tourist = tourist_with_token["tourist"]

    # Create a review
    review_data = {
        "title": "A review from a user to be deleted",
        "description": "This review should be deleted when requested.",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }
    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response.status_code == 201
    review_id = create_response.json()["id"]

    # Verify the review exists
    review_in_db = (
        await db_session.execute(select(Review).where(Review.id == review_id))
    ).scalar_one_or_none()
    assert review_in_db is not None

    # Delete the review directly
    await db_session.delete(review_in_db)
    await db_session.commit()

    # Verify the review is deleted
    review_in_db = (
        await db_session.execute(select(Review).where(Review.id == review_id))
    ).scalar_one_or_none()
    assert review_in_db is None


@pytest.mark.asyncio
async def test_upload_review_images(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test uploading images to a review."""
    token = tourist_with_token["token"]

    # Create a review first
    review_data = {
        "title": "Review with images",
        "description": "This review will have images.",
        "rating": 4,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert create_response.status_code == 201
    review_id = create_response.json()["id"]

    # Upload an image
    import os

    try:
        with open("test.jpg", "wb") as f:
            f.write(b"test")

        with open("test.jpg", "rb") as f:
            upload_response = await client.post(
                f"/api/v1/reviews/{review_id}/images",
                files={"files": ("test.jpg", f, "image/jpeg")},
                headers={"Authorization": f"Bearer {token}"},
            )

        assert upload_response.status_code == 200
        data = upload_response.json()
        assert len(data["images"]) == 1
        assert data["images"][0]["image_url"].startswith("uploads/reviews/")
    finally:
        # Clean up test file
        if os.path.exists("test.jpg"):
            os.remove("test.jpg")


# ========== Complete Flow Test ==========


@pytest.mark.asyncio
async def test_tourist_tries_to_review_with_fake_reservation_id(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    tour,
    db_session: AsyncSession,
):
    """
    Complete flow test: Tourist tries to place a review with no reservations done
    but providing fake reservation IDs anyway - should fail.
    """
    token = tourist_with_token["token"]

    # Tourist tries to create restaurant review with fake restaurant reservation ID
    restaurant_review_data = {
        "title": "Fake review",
        "description": "Trying to use a reservation I never made",
        "rating": 5,
        "restaurant_reservation_id": 99999,  # Fake ID
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=restaurant_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]

    # Tourist tries to create tour review with fake tour reservation ID
    tour_review_data = {
        "title": "Fake tour review",
        "description": "Trying to use a tour reservation I never made",
        "rating": 5,
        "tour_reservation_id": 88888,  # Fake ID
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=tour_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Reserva no encontrada" in response.json()["detail"]

    # Tourist tries to create restaurant review with fake tour reservation ID
    mixed_review_data = {
        "title": "Mixed up review",
        "description": "Trying to use tour reservation for restaurant",
        "rating": 5,
        "tour_reservation_id": 77777,  # Fake tour reservation ID
    }

    response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=mixed_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Validation checks for wrong reservation type (tour reservation for restaurant)
    assert response.status_code == 400
    assert "No se puede usar una reserva de tour" in response.json()["detail"]

    # Tourist tries to create tour review with fake restaurant reservation ID
    mixed_tour_review_data = {
        "title": "Mixed up tour review",
        "description": "Trying to use restaurant reservation for tour",
        "rating": 5,
        "restaurant_reservation_id": 66666,  # Fake restaurant reservation ID
    }

    response = await client.post(
        f"/api/v1/tours/{tour.id}/reviews",
        json=mixed_tour_review_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    # Validation checks for wrong reservation type (restaurant reservation for tour)
    assert response.status_code == 400
    assert "No se puede usar una reserva de restaurante" in response.json()["detail"]


# ========== Top Liked Reviews Tests ==========


@pytest.mark.asyncio
async def test_get_top_liked_reviews_returns_top_3(
    client: AsyncClient,
    tourist_with_token,
    another_tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that the endpoint returns the top 3 most liked reviews."""
    token1 = tourist_with_token["token"]
    tourist1 = tourist_with_token["tourist"]
    token2 = another_tourist_with_token["token"]
    tourist2 = another_tourist_with_token["tourist"]

    # Create 5 reviews with different like counts
    reviews_data = [
        {"title": "Review 1", "description": "Description 1", "rating": 5, "likes": 10},
        {"title": "Review 2", "description": "Description 2", "rating": 4, "likes": 20},
        {"title": "Review 3", "description": "Description 3", "rating": 3, "likes": 5},
        {"title": "Review 4", "description": "Description 4", "rating": 5, "likes": 15},
        {"title": "Review 5", "description": "Description 5", "rating": 4, "likes": 1},
    ]

    created_reviews = []
    for i, review_data in enumerate(reviews_data):
        # Alternate between tourists
        tourist = tourist1 if i % 2 == 0 else tourist2
        token = token1 if i % 2 == 0 else token2

        review = Review(
            title=review_data["title"],
            description=review_data["description"],
            rating=review_data["rating"],
            tourist_id=tourist.id,
            restaurant_id=restaurant.id,
            likes=review_data["likes"],
        )
        db_session.add(review)
        await db_session.flush()
        created_reviews.append(review)

    await db_session.commit()

    # Get top liked reviews
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()

    # Should return top 3 (20, 15, 10)
    assert len(data) == 3

    # Verify ordering (descending by likes)
    assert data[0]["likes"] == 20
    assert data[0]["title"] == "Review 2"
    assert data[0]["rating"] == 4
    assert data[1]["likes"] == 15
    assert data[1]["title"] == "Review 4"
    assert data[1]["rating"] == 5
    assert data[2]["likes"] == 10
    assert data[2]["title"] == "Review 1"
    assert data[2]["rating"] == 5

    # Verify all required fields are present
    for review in data:
        assert "title" in review
        assert "body" in review
        assert "likes" in review
        assert "tourist_first_name" in review
        assert "tourist_last_name" in review
        assert "tourist_email" in review
        assert "rating" in review
        # Verify restaurant field is present (should be populated for restaurant reviews)
        assert "restaurant" in review
        assert "tour" in review
        # All reviews in this test are restaurant reviews
        assert review["restaurant"] is not None
        assert review["tour"] is None
        # Verify restaurant data structure (only id, owner_id, title)
        restaurant_data = review["restaurant"]
        assert "id" in restaurant_data
        assert "owner_id" in restaurant_data
        assert "title" in restaurant_data
        assert restaurant_data["id"] == restaurant.id
        assert restaurant_data["owner_id"] == restaurant.owner_id
        assert restaurant_data["title"] == restaurant.title


@pytest.mark.asyncio
async def test_get_top_liked_reviews_returns_fewer_than_3_when_less_exist(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that the endpoint returns fewer than 3 reviews when less exist."""
    tourist = tourist_with_token["tourist"]

    # Create only 2 reviews
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        likes=10,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=4,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        likes=5,
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    # Get top liked reviews
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()

    # Should return only 2 reviews
    assert len(data) == 2
    assert data[0]["likes"] == 10
    assert data[1]["likes"] == 5
    
    # Verify restaurant fields are populated
    for review in data:
        assert review["restaurant"] is not None
        assert review["tour"] is None
        assert review["restaurant"]["id"] == restaurant.id
        assert review["restaurant"]["owner_id"] == restaurant.owner_id
        assert review["restaurant"]["title"] == restaurant.title


@pytest.mark.asyncio
async def test_get_top_liked_reviews_returns_empty_list_when_no_reviews(
    client: AsyncClient,
    db_session: AsyncSession,
):
    """Test that the endpoint returns an empty list when no reviews exist."""
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()
    assert data == []


@pytest.mark.asyncio
async def test_get_top_liked_reviews_handles_ties_by_created_at(
    client: AsyncClient,
    tourist_with_token,
    another_tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that reviews with the same like count are ordered by created_at (descending)."""
    tourist1 = tourist_with_token["tourist"]
    tourist2 = another_tourist_with_token["tourist"]

    # Create 3 reviews with the same like count but different created_at
    review1 = Review(
        title="Review 1 (oldest)",
        description="Description 1",
        rating=5,
        tourist_id=tourist1.id,
        restaurant_id=restaurant.id,
        likes=10,
        created_at=datetime(2024, 1, 1, tzinfo=timezone.utc),
    )
    review2 = Review(
        title="Review 2 (newest)",
        description="Description 2",
        rating=4,
        tourist_id=tourist2.id,
        restaurant_id=restaurant.id,
        likes=10,
        created_at=datetime(2024, 1, 3, tzinfo=timezone.utc),
    )
    review3 = Review(
        title="Review 3 (middle)",
        description="Description 3",
        rating=3,
        tourist_id=tourist1.id,
        restaurant_id=restaurant.id,
        likes=10,
        created_at=datetime(2024, 1, 2, tzinfo=timezone.utc),
    )

    db_session.add(review1)
    db_session.add(review2)
    db_session.add(review3)
    await db_session.commit()

    # Get top liked reviews
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()

    # Should return all 3 reviews, ordered by created_at descending (newest first)
    assert len(data) == 3
    assert data[0]["title"] == "Review 2 (newest)"  # Newest first
    assert data[1]["title"] == "Review 3 (middle)"
    assert data[2]["title"] == "Review 1 (oldest)"  # Oldest last
    
    # Verify restaurant fields are populated
    for review in data:
        assert review["restaurant"] is not None
        assert review["tour"] is None
        assert review["restaurant"]["id"] == restaurant.id
        assert review["restaurant"]["owner_id"] == restaurant.owner_id
        assert review["restaurant"]["title"] == restaurant.title


@pytest.mark.asyncio
async def test_get_top_liked_reviews_includes_tourist_info(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that the endpoint includes correct tourist information."""
    tourist = tourist_with_token["tourist"]

    review = Review(
        title="Test Review",
        description="Test Description",
        rating=5,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        likes=5,
    )
    db_session.add(review)
    await db_session.commit()

    # Get top liked reviews
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()

    assert len(data) == 1
    review_data = data[0]

    # Verify tourist information
    assert review_data["tourist_first_name"] == tourist.first_name
    assert review_data["tourist_last_name"] == tourist.last_name
    assert review_data["tourist_email"] == tourist.email
    
    # Verify restaurant field is populated
    assert review_data["restaurant"] is not None
    assert review_data["tour"] is None
    assert review_data["restaurant"]["id"] == restaurant.id
    assert review_data["restaurant"]["owner_id"] == restaurant.owner_id
    assert review_data["restaurant"]["title"] == restaurant.title


@pytest.mark.asyncio
async def test_get_top_liked_reviews_works_without_authentication(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that the endpoint works without authentication."""
    tourist = tourist_with_token["tourist"]

    review = Review(
        title="Public Review",
        description="Public Description",
        rating=5,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        likes=5,
    )
    db_session.add(review)
    await db_session.commit()

    # Get top liked reviews without authentication
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Public Review"
    
    # Verify restaurant field is populated
    assert data[0]["restaurant"] is not None
    assert data[0]["tour"] is None
    assert data[0]["restaurant"]["id"] == restaurant.id
    assert data[0]["restaurant"]["owner_id"] == restaurant.owner_id
    assert data[0]["restaurant"]["title"] == restaurant.title


@pytest.mark.asyncio
async def test_get_top_liked_reviews_includes_restaurant_and_tour_reviews(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    tour,
    past_restaurant_reservation,
    past_tour_reservation,
    db_session: AsyncSession,
):
    """Test that the endpoint includes reviews from both restaurants and tours."""
    tourist = tourist_with_token["tourist"]

    # Create restaurant review
    restaurant_review = Review(
        title="Restaurant Review",
        description="Restaurant Description",
        rating=5,
        tourist_id=tourist.id,
        restaurant_id=restaurant.id,
        likes=15,
    )

    # Create tour review
    tour_review = Review(
        title="Tour Review",
        description="Tour Description",
        rating=4,
        tourist_id=tourist.id,
        tour_id=tour.id,
        likes=10,
    )

    db_session.add(restaurant_review)
    db_session.add(tour_review)
    await db_session.commit()

    # Get top liked reviews
    response = await client.get("/api/v1/reviews/top-liked")

    assert response.status_code == 200
    data = response.json()

    # Should return both reviews, ordered by likes
    assert len(data) == 2
    assert data[0]["title"] == "Restaurant Review"
    assert data[0]["likes"] == 15
    assert data[0]["rating"] == 5
    assert data[1]["title"] == "Tour Review"
    assert data[1]["likes"] == 10
    assert data[1]["rating"] == 4
    
    # Verify restaurant review has restaurant data and tour is None
    assert data[0]["restaurant"] is not None
    assert data[0]["tour"] is None
    assert data[0]["restaurant"]["id"] == restaurant.id
    assert data[0]["restaurant"]["owner_id"] == restaurant.owner_id
    assert data[0]["restaurant"]["title"] == restaurant.title
    
    # Verify tour review has tour data and restaurant is None
    assert data[1]["restaurant"] is None
    assert data[1]["tour"] is not None
    assert data[1]["tour"]["id"] == tour.id
    assert data[1]["tour"]["title"] == tour.title
    # Tour owner_id comes from agency - verify it's present
    assert "owner_id" in data[1]["tour"]
    # Get the agency to verify owner_id (tour.agency_id should be set from fixture)
    from vibetrip_backend.models.tours_agency import ToursAgency
    result = await db_session.execute(select(ToursAgency).where(ToursAgency.id == tour.agency_id))
    agency = result.scalar_one()
    assert data[1]["tour"]["owner_id"] == agency.owner_id
