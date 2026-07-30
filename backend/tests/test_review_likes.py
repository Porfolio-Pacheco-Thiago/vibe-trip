"""Tests for review like/unlike functionality."""

import pytest
import pytest_asyncio
from datetime import date, time, timedelta
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.tourist import Tourist
from tests.conftest import generate_test_verification_code


@pytest_asyncio.fixture
async def tourist_with_token(client: AsyncClient, db_session: AsyncSession):
    """Create a tourist and return tourist object with auth token."""
    tourist = Tourist(
        email="tourist@example.com",
        first_name="Test",
        last_name="Tourist",
        hashed_password=hash_password("password123!"),
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()
    await db_session.refresh(tourist)
    
    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)
    
    return {"tourist": tourist, "token": token}


@pytest_asyncio.fixture
async def another_tourist_with_token(db_session: AsyncSession):
    """Create another tourist for testing."""
    tourist = Tourist(
        email="another_tourist@example.com",
        first_name="Another",
        last_name="Tourist",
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
async def another_tourist_reservation(
    another_tourist_with_token, restaurant, db_session: AsyncSession
):
    """Create a past restaurant reservation for another tourist."""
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
        first_name="Another",
        last_name="Tourist",
        email="another_tourist@example.com",
        phone="+1234567890",
        verification_code=code,
    )
    db_session.add(reservation)
    await db_session.commit()
    await db_session.refresh(reservation)
    return reservation


@pytest.mark.asyncio
async def test_like_review(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test liking a review."""
    token = tourist_with_token["token"]

    # Create a review first
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing and the service was excellent.",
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
    
    # Like the review
    like_response = await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert like_response.status_code == 200
    like_data = like_response.json()
    assert "like_id" in like_data
    assert like_data["message"] == "Like agregado exitosamente"


@pytest.mark.asyncio
async def test_like_review_twice(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that liking a review twice returns the same like."""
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
    
    # Like the review twice
    like_response1 = await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    like_response2 = await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert like_response1.status_code == 200
    assert like_response2.status_code == 200
    
    like1 = like_response1.json()
    like2 = like_response2.json()
    
    # Second like should return message that it's already liked
    assert "Ya has dado like" in like2["message"]
    assert like1["like_id"] == like2["like_id"]


@pytest.mark.asyncio
async def test_unlike_review(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test unliking a review."""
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
    
    # Like the review
    await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # Unlike the review
    unlike_response = await client.delete(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert unlike_response.status_code == 200
    assert "removido exitosamente" in unlike_response.json()["message"]


@pytest.mark.asyncio
async def test_unlike_review_without_liking(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that unliking a review that wasn't liked returns 404."""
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
    
    # Try to unlike without liking first
    unlike_response = await client.delete(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert unlike_response.status_code == 404


@pytest.mark.asyncio
async def test_review_shows_like_info_when_authenticated(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that review GET shows like info when user is authenticated."""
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
    
    # Like the review
    await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # Get reviews
    list_response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert list_response.status_code == 200
    reviews = list_response.json()
    assert len(reviews) == 1
    
    review = reviews[0]
    assert review["user_liked"] is True
    assert review["like_id"] is not None
    assert review["likes_count"] == 1


@pytest.mark.asyncio
async def test_review_shows_like_count_without_authentication(
    client: AsyncClient,
    tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that review GET shows like count even without authentication."""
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
    
    # Like the review
    await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token}"},
    )
    
    # Get reviews without authentication
    list_response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews"
    )
    
    assert list_response.status_code == 200
    reviews = list_response.json()
    assert len(reviews) == 1
    
    review = reviews[0]
    assert review["user_liked"] is False  # Not authenticated
    assert review["like_id"] is None  # Not authenticated
    assert review["likes_count"] == 1  # But count is shown


@pytest.mark.asyncio
async def test_multiple_users_can_like_same_review(
    client: AsyncClient,
    tourist_with_token,
    another_tourist_with_token,
    restaurant,
    past_restaurant_reservation,
    db_session: AsyncSession,
):
    """Test that multiple users can like the same review."""
    token1 = tourist_with_token["token"]
    token2 = another_tourist_with_token["token"]

    # Create a review with first tourist
    review_data = {
        "title": "Great food!",
        "description": "The food was amazing.",
        "rating": 5,
        "restaurant_reservation_id": past_restaurant_reservation.id,
    }

    create_response = await client.post(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        json=review_data,
        headers={"Authorization": f"Bearer {token1}"},
    )
    review_id = create_response.json()["id"]
    
    # Both tourists like the review
    await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token1}"},
    )
    await client.post(
        f"/api/v1/reviews/{review_id}/like",
        headers={"Authorization": f"Bearer {token2}"},
    )
    
    # Get reviews with first tourist
    list_response = await client.get(
        f"/api/v1/restaurants/{restaurant.id}/reviews",
        headers={"Authorization": f"Bearer {token1}"},
    )
    
    reviews = list_response.json()
    assert len(reviews) == 1
    
    review = reviews[0]
    assert review["likes_count"] == 2  # Both tourists liked it
    assert review["user_liked"] is True  # First tourist liked it
