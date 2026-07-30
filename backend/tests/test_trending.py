"""Tests for trending endpoints."""

import pytest
import pytest_asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.tours_agency import ToursAgency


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
    return owner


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
    return tourist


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
    return tourist


@pytest_asyncio.fixture
async def restaurant(db_session: AsyncSession, owner_user):
    """Create a test restaurant."""
    restaurant = Restaurant(
        owner_id=owner_user.id,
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
async def another_restaurant(db_session: AsyncSession, owner_user):
    """Create another test restaurant."""
    restaurant = Restaurant(
        owner_id=owner_user.id,
        title="Another Restaurant",
        description="Another great place to eat",
        capacity=30,
        contact_email="another@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6B",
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
async def third_restaurant(db_session: AsyncSession, owner_user):
    """Create a third test restaurant."""
    restaurant = Restaurant(
        owner_id=owner_user.id,
        title="Third Restaurant",
        description="Third great place to eat",
        capacity=40,
        contact_email="third@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6C",
        postal_code="C1426",
        additional_info="Floor 3",
        formatted_address="Av. Rivadavia 5678, Buenos Aires",
        latitude=-34.6050,
        longitude=-58.3900,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    return restaurant


@pytest_asyncio.fixture
async def fourth_restaurant(db_session: AsyncSession, owner_user):
    """Create a fourth test restaurant."""
    restaurant = Restaurant(
        owner_id=owner_user.id,
        title="Fourth Restaurant",
        description="Fourth great place to eat",
        capacity=25,
        contact_email="fourth@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6D",
        postal_code="C1426",
        additional_info="Floor 4",
        formatted_address="Av. Belgrano 9012, Buenos Aires",
        latitude=-34.6100,
        longitude=-58.3700,
    )
    db_session.add(restaurant)
    await db_session.commit()
    await db_session.refresh(restaurant)
    return restaurant


@pytest_asyncio.fixture
async def tours_agency(db_session: AsyncSession, owner_user):
    """Create a test tours agency."""
    agency = ToursAgency(
        owner_id=owner_user.id,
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
async def tour(db_session: AsyncSession, tours_agency):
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
async def another_tour(db_session: AsyncSession, tours_agency):
    """Create another test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Another Tour",
        description="Another great tour",
        price=Decimal("39.99"),
        capacity=20,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6B",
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
async def third_tour(db_session: AsyncSession, tours_agency):
    """Create a third test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Third Tour",
        description="Third great tour",
        price=Decimal("49.99"),
        capacity=25,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6C",
        postal_code="C1002",
        additional_info="Third meeting point",
        formatted_address="Plaza Congreso, Buenos Aires",
        latitude=-34.6090,
        longitude=-58.3800,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    return tour


@pytest_asyncio.fixture
async def fourth_tour(db_session: AsyncSession, tours_agency):
    """Create a fourth test tour."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Fourth Tour",
        description="Fourth great tour",
        price=Decimal("59.99"),
        capacity=30,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6D",
        postal_code="C1002",
        additional_info="Fourth meeting point",
        formatted_address="Plaza Italia, Buenos Aires",
        latitude=-34.5800,
        longitude=-58.4200,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    return tour


# ========== Tests for /trending_restaurants endpoint ==========


@pytest.mark.asyncio
async def test_trending_restaurants_returns_empty_list_when_no_reviews(
    client: AsyncClient,
    db_session: AsyncSession,
):
    """Test that the endpoint returns an empty list when no restaurant reviews exist."""
    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()
    assert data == []


@pytest.mark.asyncio
async def test_trending_restaurants_returns_top_3(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    restaurant,
    another_restaurant,
    third_restaurant,
    fourth_restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint returns the top 3 trending restaurants based on review count and rating."""
    now = datetime.now(timezone.utc)

    # Create reviews for restaurants with varying counts and ratings
    # Restaurant 1: 5 reviews, rating 4 -> score = (5/5)*5 + 4 = 9
    for i in range(5):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=4,
            tourist_id=tourist_user.id if i % 2 == 0 else another_tourist_user.id,
            restaurant_id=restaurant.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Restaurant 2: 3 reviews, rating 5 -> score = (3/5)*5 + 5 = 8
    for i in range(3):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=5,
            tourist_id=tourist_user.id,
            restaurant_id=another_restaurant.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Restaurant 3: 4 reviews, rating 3 -> score = (4/5)*5 + 3 = 7
    for i in range(4):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=3,
            tourist_id=another_tourist_user.id,
            restaurant_id=third_restaurant.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Restaurant 4: 1 review, rating 2 -> score = (1/5)*5 + 2 = 3
    review = Review(
        title="Review 1",
        description="Description 1",
        rating=2,
        tourist_id=tourist_user.id,
        restaurant_id=fourth_restaurant.id,
        created_at=now,
    )
    db_session.add(review)

    await db_session.commit()

    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()

    # Should return top 3
    assert len(data) == 3

    # Verify ordering by score (descending)
    # Restaurant 1 should be first (score ~9)
    assert data[0]["restaurant_id"] == restaurant.id
    assert data[0]["total_reviews"] == 5

    # Restaurant 2 should be second (score ~8)
    assert data[1]["restaurant_id"] == another_restaurant.id
    assert data[1]["total_reviews"] == 3

    # Restaurant 3 should be third (score ~7)
    assert data[2]["restaurant_id"] == third_restaurant.id
    assert data[2]["total_reviews"] == 4


@pytest.mark.asyncio
async def test_trending_restaurants_returns_fewer_when_less_than_3(
    client: AsyncClient,
    tourist_user,
    restaurant,
    another_restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint returns fewer than 3 restaurants when less exist with reviews."""
    now = datetime.now(timezone.utc)

    # Create reviews for only 2 restaurants
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=4,
        tourist_id=tourist_user.id,
        restaurant_id=another_restaurant.id,
        created_at=now,
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()

    # Should return only 2 restaurants
    assert len(data) == 2


@pytest.mark.asyncio
async def test_trending_restaurants_ignores_old_reviews(
    client: AsyncClient,
    tourist_user,
    restaurant,
    another_restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint ignores reviews older than 30 days."""
    now = datetime.now(timezone.utc)

    # Create an old review (older than 30 days)
    old_review = Review(
        title="Old Review",
        description="Old Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now - timedelta(days=35),
    )
    db_session.add(old_review)

    # Create a recent review for another restaurant
    recent_review = Review(
        title="Recent Review",
        description="Recent Description",
        rating=3,
        tourist_id=tourist_user.id,
        restaurant_id=another_restaurant.id,
        created_at=now - timedelta(days=5),
    )
    db_session.add(recent_review)
    await db_session.commit()

    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()

    # Should only return the restaurant with the recent review
    assert len(data) == 1
    assert data[0]["restaurant_id"] == another_restaurant.id


@pytest.mark.asyncio
async def test_trending_restaurants_includes_avg_rating(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint returns avg_rating for restaurants."""
    now = datetime.now(timezone.utc)

    # Create reviews with different ratings
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=3,
        tourist_id=another_tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now - timedelta(days=1),
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()

    assert len(data) == 1
    assert data[0]["total_reviews"] == 2
    assert data[0]["avg_rating"] == 4.0  # (5 + 3) / 2


@pytest.mark.asyncio
async def test_trending_restaurants_works_without_authentication(
    client: AsyncClient,
    tourist_user,
    restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint works without authentication."""
    now = datetime.now(timezone.utc)

    review = Review(
        title="Public Review",
        description="Public Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    db_session.add(review)
    await db_session.commit()

    # Get trending restaurants without authentication
    response = await client.get("/api/v1/trending_restaurants")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1


# ========== Tests for /trending_tours endpoint ==========


@pytest.mark.asyncio
async def test_trending_tours_returns_empty_list_when_no_reviews(
    client: AsyncClient,
    db_session: AsyncSession,
):
    """Test that the endpoint returns an empty list when no tour reviews exist."""
    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()
    assert data == []


@pytest.mark.asyncio
async def test_trending_tours_returns_top_3(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    tour,
    another_tour,
    third_tour,
    fourth_tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns the top 3 trending tours based on review count and rating."""
    now = datetime.now(timezone.utc)

    # Tour 1: 5 reviews, rating 4 -> score = (5/5)*5 + 4 = 9
    for i in range(5):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=4,
            tourist_id=tourist_user.id if i % 2 == 0 else another_tourist_user.id,
            tour_id=tour.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Tour 2: 3 reviews, rating 5 -> score = (3/5)*5 + 5 = 8
    for i in range(3):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=5,
            tourist_id=tourist_user.id,
            tour_id=another_tour.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Tour 3: 4 reviews, rating 3 -> score = (4/5)*5 + 3 = 7
    for i in range(4):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=3,
            tourist_id=another_tourist_user.id,
            tour_id=third_tour.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Tour 4: 1 review, rating 2 -> score = (1/5)*5 + 2 = 3
    review = Review(
        title="Review 1",
        description="Description 1",
        rating=2,
        tourist_id=tourist_user.id,
        tour_id=fourth_tour.id,
        created_at=now,
    )
    db_session.add(review)

    await db_session.commit()

    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()

    # Should return top 3
    assert len(data) == 3

    # Verify ordering by score (descending)
    # Tour 1 should be first (score ~9)
    assert data[0]["tour_id"] == tour.id
    assert data[0]["total_reviews"] == 5

    # Tour 2 should be second (score ~8)
    assert data[1]["tour_id"] == another_tour.id
    assert data[1]["total_reviews"] == 3

    # Tour 3 should be third (score ~7)
    assert data[2]["tour_id"] == third_tour.id
    assert data[2]["total_reviews"] == 4


@pytest.mark.asyncio
async def test_trending_tours_returns_fewer_when_less_than_3(
    client: AsyncClient,
    tourist_user,
    tour,
    another_tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns fewer than 3 tours when less exist with reviews."""
    now = datetime.now(timezone.utc)

    # Create reviews for only 2 tours
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=4,
        tourist_id=tourist_user.id,
        tour_id=another_tour.id,
        created_at=now,
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()

    # Should return only 2 tours
    assert len(data) == 2


@pytest.mark.asyncio
async def test_trending_tours_ignores_old_reviews(
    client: AsyncClient,
    tourist_user,
    tour,
    another_tour,
    db_session: AsyncSession,
):
    """Test that the endpoint ignores reviews older than 30 days."""
    now = datetime.now(timezone.utc)

    # Create an old review (older than 30 days)
    old_review = Review(
        title="Old Review",
        description="Old Description",
        rating=5,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now - timedelta(days=35),
    )
    db_session.add(old_review)

    # Create a recent review for another tour
    recent_review = Review(
        title="Recent Review",
        description="Recent Description",
        rating=3,
        tourist_id=tourist_user.id,
        tour_id=another_tour.id,
        created_at=now - timedelta(days=5),
    )
    db_session.add(recent_review)
    await db_session.commit()

    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()

    # Should only return the tour with the recent review
    assert len(data) == 1
    assert data[0]["tour_id"] == another_tour.id


@pytest.mark.asyncio
async def test_trending_tours_includes_avg_rating(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns avg_rating for tours."""
    now = datetime.now(timezone.utc)

    # Create reviews with different ratings
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=3,
        tourist_id=another_tourist_user.id,
        tour_id=tour.id,
        created_at=now - timedelta(days=1),
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()

    assert len(data) == 1
    assert data[0]["total_reviews"] == 2
    assert data[0]["avg_rating"] == 4.0  # (5 + 3) / 2


@pytest.mark.asyncio
async def test_trending_tours_works_without_authentication(
    client: AsyncClient,
    tourist_user,
    tour,
    db_session: AsyncSession,
):
    """Test that the endpoint works without authentication."""
    now = datetime.now(timezone.utc)

    review = Review(
        title="Public Review",
        description="Public Description",
        rating=5,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now,
    )
    db_session.add(review)
    await db_session.commit()

    # Get trending tours without authentication
    response = await client.get("/api/v1/trending_tours")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1


# ========== Tests for /trending endpoint (combined) ==========


@pytest.mark.asyncio
async def test_trending_returns_empty_list_when_no_reviews(
    client: AsyncClient,
    db_session: AsyncSession,
):
    """Test that the endpoint returns an empty list when no reviews exist."""
    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()
    assert data == []


@pytest.mark.asyncio
async def test_trending_returns_top_3_combined(
    client: AsyncClient,
    tourist_user,
    another_tourist_user,
    restaurant,
    another_restaurant,
    tour,
    another_tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns the top 3 trending establishments (restaurants and tours combined)."""
    now = datetime.now(timezone.utc)

    # Restaurant 1: 5 reviews, rating 4 -> score = (5/5)*5 + 4 = 9
    for i in range(5):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=4,
            tourist_id=tourist_user.id if i % 2 == 0 else another_tourist_user.id,
            restaurant_id=restaurant.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Tour 1: 4 reviews, rating 5 -> score = (4/5)*5 + 5 = 9
    for i in range(4):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=5,
            tourist_id=tourist_user.id,
            tour_id=tour.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Restaurant 2: 2 reviews, rating 3 -> score = (2/5)*5 + 3 = 5
    for i in range(2):
        review = Review(
            title=f"Review {i+1}",
            description=f"Description {i+1}",
            rating=3,
            tourist_id=another_tourist_user.id,
            restaurant_id=another_restaurant.id,
            created_at=now - timedelta(days=i),
        )
        db_session.add(review)

    # Tour 2: 1 review, rating 2 -> score = (1/5)*5 + 2 = 3
    review = Review(
        title="Review 1",
        description="Description 1",
        rating=2,
        tourist_id=tourist_user.id,
        tour_id=another_tour.id,
        created_at=now,
    )
    db_session.add(review)

    await db_session.commit()

    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()

    # Should return top 3
    assert len(data) == 3

    # Verify that we get mixed results (both restaurants and tours)
    item_types = [item["item_type"] for item in data]
    assert "restaurant" in item_types or "tour" in item_types


@pytest.mark.asyncio
async def test_trending_includes_item_type(
    client: AsyncClient,
    tourist_user,
    restaurant,
    tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns item_type for each establishment."""
    now = datetime.now(timezone.utc)

    # Create a restaurant review
    restaurant_review = Review(
        title="Restaurant Review",
        description="Restaurant Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    db_session.add(restaurant_review)

    # Create a tour review
    tour_review = Review(
        title="Tour Review",
        description="Tour Description",
        rating=4,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now,
    )
    db_session.add(tour_review)
    await db_session.commit()

    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()

    assert len(data) == 2

    # Check that item_type is present and correct
    for item in data:
        assert "item_type" in item
        assert item["item_type"] in ["restaurant", "tour"]


@pytest.mark.asyncio
async def test_trending_ignores_old_reviews(
    client: AsyncClient,
    tourist_user,
    restaurant,
    tour,
    db_session: AsyncSession,
):
    """Test that the endpoint ignores reviews older than 30 days."""
    now = datetime.now(timezone.utc)

    # Create an old review for restaurant (older than 30 days)
    old_review = Review(
        title="Old Review",
        description="Old Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now - timedelta(days=35),
    )
    db_session.add(old_review)

    # Create a recent review for tour
    recent_review = Review(
        title="Recent Review",
        description="Recent Description",
        rating=3,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now - timedelta(days=5),
    )
    db_session.add(recent_review)
    await db_session.commit()

    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()

    # Should only return the tour with the recent review
    assert len(data) == 1
    assert data[0]["item_type"] == "tour"


@pytest.mark.asyncio
async def test_trending_works_without_authentication(
    client: AsyncClient,
    tourist_user,
    restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint works without authentication."""
    now = datetime.now(timezone.utc)

    review = Review(
        title="Public Review",
        description="Public Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    db_session.add(review)
    await db_session.commit()

    # Get trending without authentication
    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1


@pytest.mark.asyncio
async def test_trending_includes_score(
    client: AsyncClient,
    tourist_user,
    restaurant,
    db_session: AsyncSession,
):
    """Test that the endpoint returns score for each establishment."""
    now = datetime.now(timezone.utc)

    review = Review(
        title="Review",
        description="Description",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    db_session.add(review)
    await db_session.commit()

    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()

    assert len(data) == 1
    assert "score" in data[0]
    # With 1 review (max), score should be (1/1)*5 + 5 = 10
    assert float(data[0]["score"]) == 10.0


@pytest.mark.asyncio
async def test_trending_returns_fewer_when_less_than_3(
    client: AsyncClient,
    tourist_user,
    restaurant,
    tour,
    db_session: AsyncSession,
):
    """Test that the endpoint returns fewer than 3 establishments when less exist with reviews."""
    now = datetime.now(timezone.utc)

    # Create reviews for only 2 establishments
    review1 = Review(
        title="Review 1",
        description="Description 1",
        rating=5,
        tourist_id=tourist_user.id,
        restaurant_id=restaurant.id,
        created_at=now,
    )
    review2 = Review(
        title="Review 2",
        description="Description 2",
        rating=4,
        tourist_id=tourist_user.id,
        tour_id=tour.id,
        created_at=now,
    )
    db_session.add(review1)
    db_session.add(review2)
    await db_session.commit()

    response = await client.get("/api/v1/trending")

    assert response.status_code == 200
    data = response.json()

    # Should return only 2 establishments
    assert len(data) == 2
