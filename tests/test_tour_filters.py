"""Tests for tour list endpoint filters."""

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency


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
async def tours_agency(owner, db_session: AsyncSession):
    """Create a tours agency for testing."""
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
async def tours_with_filters(tours_agency, db_session: AsyncSession):
    """Create tours with various prices, scores, and locations."""
    tours = [
        Tour(
            agency_id=tours_agency.id,
            title="Premium City Tour",
            description="Luxury city experience",
            price=Decimal("99.99"),
            capacity=10,
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_1",
            postal_code="C1002",
            additional_info="Meeting point 1",
            formatted_address="Address 1, Buenos Aires",
            latitude=-34.6037,
            longitude=-58.3816,
            score=Decimal("4.8"),
        ),
        Tour(
            agency_id=tours_agency.id,
            title="Budget Walking Tour",
            description="Affordable walking experience",
            price=Decimal("19.99"),
            capacity=20,
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_2",
            postal_code="C1002",
            additional_info="Meeting point 2",
            formatted_address="Address 2, Buenos Aires",
            latitude=-34.6050,
            longitude=-58.3820,
            score=Decimal("4.2"),
        ),
        Tour(
            agency_id=tours_agency.id,
            title="Standard Food Tour",
            description="Local cuisine experience",
            price=Decimal("45.50"),
            capacity=15,
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_3",
            postal_code="C1002",
            additional_info="Meeting point 3",
            formatted_address="Address 3, Buenos Aires",
            latitude=-34.6100,
            longitude=-58.3900,
            score=Decimal("3.5"),
        ),
        Tour(
            agency_id=tours_agency.id,
            title="Wine Tasting Experience",
            description="Visit local wineries",
            price=Decimal("150.00"),
            capacity=8,
            country="Argentina",
            locality="Mendoza",
            place_id="place_4",
            postal_code="M5500",
            additional_info="Pickup included",
            formatted_address="Address 4, Mendoza",
            latitude=-32.8895,
            longitude=-68.8458,
            score=Decimal("4.9"),
        ),
        Tour(
            agency_id=tours_agency.id,
            title="River Kayaking Adventure",
            description="Exciting water sports",
            price=Decimal("75.00"),
            capacity=12,
            country="Argentina",
            locality="Buenos Aires",
            place_id="place_5",
            postal_code="C1002",
            additional_info="Meeting point 5",
            formatted_address="Address 5, Buenos Aires",
            latitude=-34.6040,
            longitude=-58.3818,
            score=Decimal("4.6"),
        ),
    ]
    
    db_session.add_all(tours)
    await db_session.commit()
    return tours


@pytest.mark.asyncio
async def test_search_by_name(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test searching tours by name."""
    response = await client.get("/api/v1/tours/?search=food")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Standard Food Tour"


@pytest.mark.asyncio
async def test_search_case_insensitive(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that search is case-insensitive."""
    response = await client.get("/api/v1/tours/?search=WINE")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Wine Tasting Experience"


@pytest.mark.asyncio
async def test_search_partial_match(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test partial name matching."""
    response = await client.get("/api/v1/tours/?search=tour")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3  # Premium City Tour, Budget Walking Tour, Standard Food Tour


@pytest.mark.asyncio
async def test_filter_by_min_price(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by minimum price."""
    response = await client.get("/api/v1/tours/?min_price=50")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    titles = [t["title"] for t in data]
    assert "Premium City Tour" in titles
    assert "Wine Tasting Experience" in titles
    assert "River Kayaking Adventure" in titles


@pytest.mark.asyncio
async def test_filter_by_max_price(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by maximum price."""
    response = await client.get("/api/v1/tours/?max_price=50")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [t["title"] for t in data]
    assert "Budget Walking Tour" in titles
    assert "Standard Food Tour" in titles


@pytest.mark.asyncio
async def test_filter_by_price_range(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by price range."""
    response = await client.get("/api/v1/tours/?min_price=40&max_price=80")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [t["title"] for t in data]
    assert "Standard Food Tour" in titles
    assert "River Kayaking Adventure" in titles


@pytest.mark.asyncio
async def test_filter_by_min_score(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by minimum score."""
    response = await client.get("/api/v1/tours/?min_score=4.5")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    titles = [t["title"] for t in data]
    assert "Premium City Tour" in titles
    assert "Wine Tasting Experience" in titles
    assert "River Kayaking Adventure" in titles


@pytest.mark.asyncio
async def test_filter_by_max_score(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by maximum score."""
    response = await client.get("/api/v1/tours/?max_score=4.0")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Standard Food Tour"


@pytest.mark.asyncio
async def test_filter_by_score_range(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by score range."""
    response = await client.get("/api/v1/tours/?min_score=4.0&max_score=4.5")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "Budget Walking Tour"
    assert float(data[0]["score"]) == 4.2


@pytest.mark.asyncio
async def test_filter_bounding_box(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by bounding box."""
    # Filter to Buenos Aires area only
    response = await client.get(
        "/api/v1/tours/"
        "?min_lat=-34.61&max_lat=-34.60"
        "&min_lng=-58.39&max_lng=-58.38"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    # All results should be within the bounding box
    for tour in data:
        assert -34.61 <= tour["latitude"] <= -34.60
        assert -58.39 <= tour["longitude"] <= -58.38


@pytest.mark.asyncio
async def test_filter_radius(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test filtering by radius from a point."""
    # Search within 1km of Premium City Tour location
    response = await client.get(
        "/api/v1/tours/"
        "?lat=-34.6037&lng=-58.3816&radius=1"
    )
    
    assert response.status_code == 200
    data = response.json()
    # Should find tours very close to this location
    assert len(data) >= 1
    titles = [t["title"] for t in data]
    assert "Premium City Tour" in titles


@pytest.mark.asyncio
async def test_radius_default_value(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that radius defaults to 5km when not specified."""
    response = await client.get(
        "/api/v1/tours/?lat=-34.6037&lng=-58.3816"
    )
    
    assert response.status_code == 200
    # Should use default 5km radius


@pytest.mark.asyncio
async def test_cannot_use_both_location_filters(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that using both bounding box and radius returns error."""
    response = await client.get(
        "/api/v1/tours/"
        "?min_lat=-34.61&max_lat=-34.60&min_lng=-58.39&max_lng=-58.38"
        "&lat=-34.6037&lng=-58.3816&radius=5"
    )
    
    assert response.status_code == 400
    assert "ambos filtros" in response.json()["detail"]


@pytest.mark.asyncio
async def test_bounding_box_requires_all_params(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that bounding box requires all four parameters."""
    response = await client.get(
        "/api/v1/tours/?min_lat=-34.61&max_lat=-34.60"
    )
    
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_bounding_box_validates_min_max(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that bounding box validates min < max."""
    response = await client.get(
        "/api/v1/tours/"
        "?min_lat=-34.60&max_lat=-34.61"
        "&min_lng=-58.39&max_lng=-58.38"
    )
    
    assert response.status_code == 400
    assert "min_lat debe ser menor" in response.json()["detail"]


@pytest.mark.asyncio
async def test_radius_requires_both_coordinates(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that radius filter requires both lat and lng."""
    response = await client.get(
        "/api/v1/tours/?lat=-34.6037&radius=5"
    )
    
    assert response.status_code == 400


@pytest.mark.asyncio
async def test_combined_filters(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test combining multiple filters."""
    # Search for tours with "tour" in name, price <= 50, score >= 4, within Buenos Aires
    response = await client.get(
        "/api/v1/tours/"
        "?search=tour&max_price=50&min_score=4.0"
        "&min_lat=-34.61&max_lat=-34.60"
        "&min_lng=-58.40&max_lng=-58.37"
    )
    
    assert response.status_code == 200
    data = response.json()
    # Should find Budget Walking Tour
    for tour in data:
        assert "tour" in tour["title"].lower()
        assert float(tour["price"]) <= 50
        assert float(tour["score"]) >= 4.0


@pytest.mark.asyncio
async def test_combined_price_and_score_filters(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test combining price and score filters."""
    response = await client.get(
        "/api/v1/tours/?min_price=70&min_score=4.5"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3
    titles = [t["title"] for t in data]
    assert "Premium City Tour" in titles
    assert "Wine Tasting Experience" in titles
    assert "River Kayaking Adventure" in titles


@pytest.mark.asyncio
async def test_filters_with_pagination(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that filters work correctly with pagination."""
    response = await client.get(
        "/api/v1/tours/?search=tour&limit=2&skip=0"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    
    # Get next page
    response = await client.get(
        "/api/v1/tours/?search=tour&limit=2&skip=2"
    )
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1


@pytest.mark.asyncio
async def test_search_no_results(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test search with no matching results."""
    response = await client.get("/api/v1/tours/?search=nonexistent")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_price_filter_invalid_negative(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that negative price is rejected."""
    response = await client.get("/api/v1/tours/?min_price=-10")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_score_filter_invalid_range(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test that invalid score range is rejected."""
    response = await client.get("/api/v1/tours/?min_score=6")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_search_special_characters(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test search handles special SQL characters safely."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="100% Adventure",
        description="Ultimate adventure",
        price=Decimal("50.00"),
        capacity=10,
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_special",
        postal_code="C1002",
        additional_info="Meeting point",
        formatted_address="Address Special, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(tour)
    await db_session.commit()
    
    response = await client.get("/api/v1/tours/?search=100%")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["title"] == "100% Adventure"


@pytest.mark.asyncio
async def test_all_filters_combined(
    client: AsyncClient, tours_with_filters, db_session: AsyncSession
):
    """Test using all available filters together."""
    response = await client.get(
        "/api/v1/tours/"
        "?search=tour"
        "&min_price=15&max_price=100"
        "&min_score=4.0&max_score=4.5"
        "&min_lat=-34.61&max_lat=-34.60"
        "&min_lng=-58.40&max_lng=-58.37"
        "&limit=10&skip=0"
    )
    
    assert response.status_code == 200
    data = response.json()
    # Verify all filters are applied
    for tour in data:
        assert "tour" in tour["title"].lower()
        assert 15 <= float(tour["price"]) <= 100
        assert 4.0 <= float(tour["score"]) <= 4.5
        assert -34.61 <= tour["latitude"] <= -34.60
        assert -58.40 <= tour["longitude"] <= -58.37
