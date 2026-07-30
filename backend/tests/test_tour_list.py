"""Tests for tour list endpoint with pagination."""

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
        description="Adventure tours and experiences",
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
async def tours(tours_agency, db_session: AsyncSession):
    """Create multiple tours for testing pagination."""
    tours = []
    for i in range(25):
        tour = Tour(
            agency_id=tours_agency.id,
            title=f"Tour {i+1}",
            description=f"Description for tour {i+1}",
            price=Decimal(f"{29.99 + i}"),
            capacity=10 + i,
            country="Argentina",
            locality="Buenos Aires",
            place_id=f"place_{i+1}",
            postal_code="C1002",
            additional_info=f"Meeting point {i+1}",
            formatted_address=f"Address {i+1}, Buenos Aires",
            latitude=-34.6083 + (i * 0.001),
            longitude=-58.3712 + (i * 0.001),
        )
        tours.append(tour)
    
    db_session.add_all(tours)
    await db_session.commit()
    return tours


@pytest.mark.asyncio
async def test_list_tours_default_pagination(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours with default pagination."""
    response = await client.get("/api/v1/tours/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 20  # Default limit
    assert data[0]["title"] == "Tour 1"


@pytest.mark.asyncio
async def test_list_tours_custom_limit(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours with custom limit."""
    response = await client.get("/api/v1/tours/?limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 10
    assert data[0]["title"] == "Tour 1"


@pytest.mark.asyncio
async def test_list_tours_with_skip(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours with skip parameter."""
    response = await client.get("/api/v1/tours/?skip=10&limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 10
    assert data[0]["title"] == "Tour 11"


@pytest.mark.asyncio
async def test_list_tours_last_page(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours on last page."""
    response = await client.get("/api/v1/tours/?skip=20&limit=10")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 5  # Only 5 remaining
    assert data[0]["title"] == "Tour 21"


@pytest.mark.asyncio
async def test_list_tours_empty(client: AsyncClient, db_session: AsyncSession):
    """Test listing tours when database is empty."""
    response = await client.get("/api/v1/tours/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_list_tours_skip_beyond_total(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours with skip beyond total count."""
    response = await client.get("/api/v1/tours/?skip=100")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0


@pytest.mark.asyncio
async def test_list_tours_max_limit(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test listing tours with maximum limit."""
    response = await client.get("/api/v1/tours/?limit=100")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 25  # Only 25 tours exist


@pytest.mark.asyncio
async def test_list_tours_limit_exceeds_max(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test that limit exceeding maximum is rejected."""
    response = await client.get("/api/v1/tours/?limit=101")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_tours_negative_skip(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test that negative skip is rejected."""
    response = await client.get("/api/v1/tours/?skip=-1")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_tours_negative_limit(
    client: AsyncClient, tours, db_session: AsyncSession
):
    """Test that negative or zero limit is rejected."""
    response = await client.get("/api/v1/tours/?limit=0")
    
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_list_tours_returns_all_fields(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test that all tour fields are returned."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="Complete Tour",
        description="Full description of the tour",
        price=Decimal("99.99"),
        capacity=20,
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_complete",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
        score=Decimal("4.5"),
    )
    db_session.add(tour)
    await db_session.commit()
    
    response = await client.get("/api/v1/tours/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    
    tour_data = data[0]
    assert tour_data["id"] == tour.id
    assert tour_data["agency_id"] == tours_agency.id
    assert tour_data["title"] == "Complete Tour"
    assert tour_data["description"] == "Full description of the tour"
    assert float(tour_data["price"]) == 99.99
    assert tour_data["capacity"] == 20
    assert tour_data["country"] == "Argentina"
    assert tour_data["locality"] == "Buenos Aires"
    assert tour_data["latitude"] == -34.6083
    assert tour_data["longitude"] == -58.3712
    assert float(tour_data["score"]) == 4.5


@pytest.mark.asyncio
async def test_list_tours_multiple_agencies(
    client: AsyncClient, owner, db_session: AsyncSession
):
    """Test that tours from multiple agencies are listed."""
    # Create two agencies
    agency1 = ToursAgency(
        owner_id=owner.id,
        title="Agency 1",
        description="First agency",
        contact_email="agency1@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_1",
        postal_code="C1426",
        additional_info="Floor 1",
        formatted_address="Address 1",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    agency2 = ToursAgency(
        owner_id=owner.id,
        title="Agency 2",
        description="Second agency",
        contact_email="agency2@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_2",
        postal_code="C1426",
        additional_info="Floor 2",
        formatted_address="Address 2",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add_all([agency1, agency2])
    await db_session.commit()
    await db_session.refresh(agency1)
    await db_session.refresh(agency2)
    
    # Create tours for each agency
    tour1 = Tour(
        agency_id=agency1.id,
        title="Tour from Agency 1",
        description="Description 1",
        price=Decimal("29.99"),
        capacity=10,
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_t1",
        postal_code="C1002",
        additional_info="Meeting 1",
        formatted_address="Address T1",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    tour2 = Tour(
        agency_id=agency2.id,
        title="Tour from Agency 2",
        description="Description 2",
        price=Decimal("39.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="place_t2",
        postal_code="C1002",
        additional_info="Meeting 2",
        formatted_address="Address T2",
        latitude=-34.6100,
        longitude=-58.3800,
    )
    db_session.add_all([tour1, tour2])
    await db_session.commit()
    
    response = await client.get("/api/v1/tours/")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [t["title"] for t in data]
    assert "Tour from Agency 1" in titles
    assert "Tour from Agency 2" in titles
    
    # Verify agency IDs are correct
    for tour_data in data:
        if tour_data["title"] == "Tour from Agency 1":
            assert tour_data["agency_id"] == agency1.id
        else:
            assert tour_data["agency_id"] == agency2.id
