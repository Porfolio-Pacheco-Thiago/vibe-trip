"""Tests for review endpoints."""

import pytest
import pytest_asyncio
from datetime import date, time, datetime, timedelta
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tourist import Tourist


@pytest_asyncio.fixture
async def tourist_with_token(client: AsyncClient, db_session: AsyncSession):
    """Create a tourist and return tourist object with auth token."""
    tourist = Tourist(
        email="tourist@example.com",
        hashed_password=hash_password("password123!"),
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
async def past_restaurant_reservation(
    tourist_with_token, restaurant, db_session: AsyncSession
):
    """Create a past restaurant reservation."""
    tourist = tourist_with_token["tourist"]
    yesterday = date.today() - timedelta(days=1)
    reservation = RestaurantReservation(
        user_id=tourist.id,
        restaurant_id=restaurant.id,
        reservation_date=yesterday,
        reservation_time=time(12, 0, 0),
        attendees=2,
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
    db_session: AsyncSession,
):
    """Test creating a restaurant review with valid data."""
    token = tourist_with_token["token"]
    
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing and the service was excellent.",
        "rating": 5,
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
    assert data["restaurant_id"] == restaurant.id
    assert data["is_verified"] is False
    assert data["likes"] == 0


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
    db_session: AsyncSession,
):
    """Test listing reviews for a restaurant."""
    token = tourist_with_token["token"]
    
    # Create a review first
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
    }
    
    await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # List reviews
    response = await client.get(f"/api/v1/restaurants/{restaurant.id}/reviews")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Great food!"
    assert data[0]["rating"] == 5


@pytest.mark.asyncio
async def test_update_review_success(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    db_session: AsyncSession,
):
    """Test updating a review within 1 day of creation."""
    token = tourist_with_token["token"]
    
    # Create a review
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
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
