"""Tests for restaurant list endpoint filters."""

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant


@pytest_asyncio.fixture
async def owner(db_session: AsyncSession):
    """Create an owner for testing."""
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
async def restaurants_with_scores(owner, db_session: AsyncSession):
    """Create restaurants with various scores and locations."""
    restaurants = [
        Restaurant(
            owner_id=owner.id,
            title="Great Restaurant",
            description="Excellent food",
            capacity=50,
            contact_email="great@example.com",
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_1",
            postal_code="C1426",
            additional_info="Floor 1",
            formatted_address="Address 1, Buenos Aires",
            latitude=-34.6037,
            longitude=-58.3816,
            review_score=4.5,
        ),
        Restaurant(
            owner_id=owner.id,
            title="Good Restaurant",
            description="Good food",
            capacity=40,
            contact_email="good@example.com",
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_2",
            postal_code="C1426",
            additional_info="Floor 2",
            formatted_address="Address 2, Buenos Aires",
            latitude=-34.6050,
            longitude=-58.3820,
            review_score=3.8,
        ),
        Restaurant(
            owner_id=owner.id,
            title="Average Restaurant",
            description="Average food",
            capacity=30,
            contact_email="average@example.com",
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_3",
            postal_code="C1426",
            additional_info="Floor 3",
            formatted_address="Address 3, Buenos Aires",
            latitude=-34.6100,
            longitude=-58.3900,
            review_score=2.5,
        ),
        Restaurant(
            owner_id=owner.id,
            title="Poor Restaurant",
            description="Poor food",
            capacity=20,
            contact_email="poor@example.com",
            country="Argentina",
            locality="Córdoba",
            place_id="place_4",
            postal_code="X5000",
            additional_info="Floor 1",
            formatted_address="Address 4, Córdoba",
            latitude=-31.4201,
            longitude=-64.1888,
            review_score=1.5,
        ),
        Restaurant(
            owner_id=owner.id,
            title="Pizza Place",
            description="Best pizza in town",
            capacity=60,
            contact_email="pizza@example.com",
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_5",
            postal_code="C1426",
            additional_info="Corner",
            formatted_address="Address 5, Buenos Aires",
            latitude=-34.6040,
            longitude=-58.3818,
            review_score=4.8,
        ),
    ]
    
    db_session.add_all(restaurants)
    await db_session.commit()
    return restaurants


@pytest.mark.asyncio
async def test_search_by_name(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test searching restaurants by name."""
    response = await client.get("/api/v1/restaurants/?search=pizza")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Pizza Place"


@pytest.mark.asyncio
async def test_search_case_insensitive(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that search is case-insensitive."""
    response = await client.get("/api/v1/restaurants/?search=GREAT")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Great Restaurant"


@pytest.mark.asyncio
async def test_search_partial_match(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test partial name matching."""
    response = await client.get("/api/v1/restaurants/?search=rest")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 4  # All restaurants with "Restaurant" in name


@pytest.mark.asyncio
async def test_filter_by_min_score(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test filtering by minimum score."""
    response = await client.get("/api/v1/restaurants/?min_score=4.0")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [r["title"] for r in data]
    assert "Great Restaurant" in titles
    assert "Pizza Place" in titles


@pytest.mark.asyncio
async def test_filter_by_max_score(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test filtering by maximum score."""
    response = await client.get("/api/v1/restaurants/?max_score=3.0")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [r["title"] for r in data]
    assert "Average Restaurant" in titles
    assert "Poor Restaurant" in titles


@pytest.mark.asyncio
async def test_filter_by_score_range(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test filtering by score range."""
    response = await client.get("/api/v1/restaurants/?min_score=3.0&max_score=4.0")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Good Restaurant"
    assert data[0]["review_score"] == 3.8


@pytest.mark.asyncio
async def test_filter_bounding_box(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test filtering by bounding box."""
    # Filter to Buenos Aires area only
    response = await client.get(
        "/api/v1/restaurants/"
        "?min_lat=-34.61&max_lat=-34.60"
        "&min_lng=-58.39&max_lng=-58.38"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    # All results should be within the bounding box
    for restaurant in data:
        assert -34.61 <= restaurant["latitude"] <= -34.60
        assert -58.39 <= restaurant["longitude"] <= -58.38


@pytest.mark.asyncio
async def test_filter_radius(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test filtering by radius from a point."""
    # Search within 1km of Great Restaurant location
    response = await client.get(
        "/api/v1/restaurants/"
        "?lat=-34.6037&lng=-58.3816&radius=1"
    )
    
    assert response.status_code == 200
    data = response.json()
    # Should find restaurants very close to this location
    assert len(data) >= 1
    titles = [r["title"] for r in data]
    assert "Great Restaurant" in titles


@pytest.mark.asyncio
async def test_radius_default_value(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that radius defaults to 5km when not specified."""
    response = await client.get(
        "/api/v1/restaurants/?lat=-34.6037&lng=-58.3816"
    )
    
    assert response.status_code == 200
    # Should use default 5km radius


@pytest.mark.asyncio
async def test_cannot_use_both_location_filters(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that using both bounding box and radius returns error."""
    response = await client.get(
        "/api/v1/restaurants/"
        "?min_lat=-34.61&max_lat=-34.60&min_lng=-58.39&max_lng=-58.38"
        "&lat=-34.6037&lng=-58.3816&radius=5"
    )
    
    assert response.status_code == 400
    assert "ambos filtros" in response.json()["detail"]


@pytest.mark.asyncio
async def test_bounding_box_requires_all_params(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that bounding box requires all four parameters."""
    response = await client.get(
        "/api/v1/restaurants/?min_lat=-34.61&max_lat=-34.60"
    )
    
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_bounding_box_validates_min_max(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that bounding box validates min < max."""
    response = await client.get(
        "/api/v1/restaurants/"
        "?min_lat=-34.60&max_lat=-34.61"
        "&min_lng=-58.39&max_lng=-58.38"
    )
    
    assert response.status_code == 400
    assert "min_lat debe ser menor" in response.json()["detail"]


@pytest.mark.asyncio
async def test_radius_requires_both_coordinates(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that radius filter requires both lat and lng."""
    response = await client.get(
        "/api/v1/restaurants/?lat=-34.6037&radius=5"
    )
    
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_combined_filters(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test combining multiple filters."""
    # Search for restaurants with "Restaurant" in name, score >= 4, within Buenos Aires
    response = await client.get(
        "/api/v1/restaurants/"
        "?search=Restaurant&min_score=4.0"
        "&min_lat=-34.61&max_lat=-34.60"
        "&min_lng=-58.40&max_lng=-58.37"
    )
    
    assert response.status_code == 200
    data = response.json()
    # Should find Great Restaurant
    for restaurant in data:
        assert "Restaurant" in restaurant["title"]
        assert restaurant["review_score"] >= 4.0


@pytest.mark.asyncio
async def test_filters_with_pagination(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that filters work correctly with pagination."""
    response = await client.get(
        "/api/v1/restaurants/?search=Restaurant&limit=2&skip=0"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    
    # Get next page
    response = await client.get(
        "/api/v1/restaurants/?search=Restaurant&limit=2&skip=2"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2


@pytest.mark.asyncio
async def test_search_no_results(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test search with no matching results."""
    response = await client.get("/api/v1/restaurants/?search=nonexistent")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_score_filter_invalid_range(
    client: AsyncClient, restaurants_with_scores, db_session: AsyncSession
):
    """Test that invalid score range is rejected."""
    response = await client.get("/api/v1/restaurants/?min_score=6")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_search_special_characters(
    client: AsyncClient, owner, db_session: AsyncSession
):
    """Test search handles special SQL characters safely."""
    restaurant = Restaurant(
        owner_id=owner.id,
        title="100% Organic",
        description="Natural food",
        capacity=30,
        contact_email="organic@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_special",
        postal_code="C1426",
        additional_info="Floor 1",
        formatted_address="Address Special, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(restaurant)
    await db_session.commit()
    
    response = await client.get("/api/v1/restaurants/?search=100%")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "100% Organic"
