"""Tests for tour POST/PUT endpoints."""

import pytest
import pytest_asyncio
from decimal import Decimal
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency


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
async def tours_agency(owner_with_token, db_session: AsyncSession):
    """Create a tours agency for testing."""
    owner = owner_with_token["owner"]
    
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


@pytest.mark.asyncio
async def test_create_tour_success(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test creating a tour with valid data."""
    token = owner_with_token["token"]
    
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "29.99",
        "capacity": 15,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        f"/api/v1/tours/?agency_id={tours_agency.id}",
        json=tour_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "City Walking Tour"
    assert data["description"] == "Explore the historic downtown area"
    assert data["agency_id"] == tours_agency.id
    assert float(data["price"]) == 29.99
    assert data["capacity"] == 15
    assert data["latitude"] == -34.6083
    assert data["longitude"] == -58.3712


@pytest.mark.asyncio
async def test_create_tour_unauthorized(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test that creating a tour without authentication fails."""
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "29.99",
        "capacity": 15,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        f"/api/v1/tours/?agency_id={tours_agency.id}",
        json=tour_data
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_create_tour_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a tour for another owner's agency fails."""
    token = owner_with_token["token"]
    
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    other_agency = ToursAgency(
        owner_id=other_owner.id,
        title="Other's Agency",
        description="Other tours",
        contact_email="other@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 3",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(other_agency)
    await db_session.commit()
    await db_session.refresh(other_agency)
    
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "29.99",
        "capacity": 15,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        f"/api/v1/tours/?agency_id={other_agency.id}",
        json=tour_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_tour_agency_not_found(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a tour for a non-existent agency fails."""
    token = owner_with_token["token"]
    
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "29.99",
        "capacity": 15,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        "/api/v1/tours/?agency_id=99999",
        json=tour_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_create_tour_negative_price(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test that creating a tour with negative price fails validation."""
    token = owner_with_token["token"]
    
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "-10.00",
        "capacity": 15,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        f"/api/v1/tours/?agency_id={tours_agency.id}",
        json=tour_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_create_tour_negative_capacity(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test that creating a tour with negative capacity fails validation."""
    token = owner_with_token["token"]
    
    tour_data = {
        "title": "City Walking Tour",
        "description": "Explore the historic downtown area",
        "price": "29.99",
        "capacity": -5,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1002",
        "additional_info": "Meeting point: Plaza de Mayo",
        "formatted_address": "Plaza de Mayo, Buenos Aires",
        "latitude": -34.6083,
        "longitude": -58.3712,
    }
    
    response = await client.post(
        f"/api/v1/tours/?agency_id={tours_agency.id}",
        json=tour_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_tour_success(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test getting a tour by ID."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="City Walking Tour",
        description="Explore the historic downtown area",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    response = await client.get(f"/api/v1/tours/{tour.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == tour.id
    assert data["title"] == "City Walking Tour"
    assert data["agency_id"] == tours_agency.id


@pytest.mark.asyncio
async def test_get_tour_not_found(client: AsyncClient):
    """Test getting a non-existent tour."""
    response = await client.get("/api/v1/tours/99999")
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_tour_success(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test updating tour attributes."""
    token = owner_with_token["token"]
    
    tour = Tour(
        agency_id=tours_agency.id,
        title="Original Title",
        description="Original description",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    update_data = {
        "title": "Updated Title",
        "description": "Updated description",
        "price": "39.99",
        "capacity": 20,
    }
    
    response = await client.put(
        f"/api/v1/tours/{tour.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Updated Title"
    assert data["description"] == "Updated description"
    assert float(data["price"]) == 39.99
    assert data["capacity"] == 20


@pytest.mark.asyncio
async def test_update_tour_partial(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test partially updating tour attributes."""
    token = owner_with_token["token"]
    
    tour = Tour(
        agency_id=tours_agency.id,
        title="Original Title",
        description="Original description",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    update_data = {
        "title": "Updated Title Only",
    }
    
    response = await client.put(
        f"/api/v1/tours/{tour.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Updated Title Only"
    assert data["description"] == "Original description"
    assert float(data["price"]) == 29.99
    assert data["capacity"] == 15


@pytest.mark.asyncio
async def test_update_tour_location(
    client: AsyncClient, owner_with_token, tours_agency, db_session: AsyncSession
):
    """Test updating tour location."""
    token = owner_with_token["token"]
    
    tour = Tour(
        agency_id=tours_agency.id,
        title="City Walking Tour",
        description="Explore the historic downtown area",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    update_data = {
        "country": "Uruguay",
        "locality": "Montevideo",
        "place_id": "NewPlaceID",
        "postal_code": "11000",
        "latitude": -34.9011,
        "longitude": -56.1645,
        "formatted_address": "Ciudad Vieja, Montevideo",
        "additional_info": "Meeting point: Plaza Independencia",
    }
    
    response = await client.put(
        f"/api/v1/tours/{tour.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "Uruguay"
    assert data["locality"] == "Montevideo"
    assert data["latitude"] == -34.9011
    assert data["longitude"] == -56.1645


@pytest.mark.asyncio
async def test_update_tour_unauthorized(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test that updating a tour without authentication fails."""
    tour = Tour(
        agency_id=tours_agency.id,
        title="City Walking Tour",
        description="Explore the historic downtown area",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point: Plaza de Mayo",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    update_data = {"title": "Updated Title"}
    
    response = await client.put(
        f"/api/v1/tours/{tour.id}",
        json=update_data
    )
    
    assert response.status_code in [401, 403]


@pytest.mark.asyncio
async def test_update_tour_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that updating another owner's tour fails."""
    token = owner_with_token["token"]
    
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    other_agency = ToursAgency(
        owner_id=other_owner.id,
        title="Other's Agency",
        description="Other tours",
        contact_email="other@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Floor 3",
        formatted_address="Av. Corrientes 1234, Buenos Aires",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    db_session.add(other_agency)
    await db_session.commit()
    await db_session.refresh(other_agency)
    
    tour = Tour(
        agency_id=other_agency.id,
        title="Other's Tour",
        description="Tour description",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1002",
        additional_info="Meeting point",
        formatted_address="Plaza de Mayo, Buenos Aires",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    db_session.add(tour)
    await db_session.commit()
    await db_session.refresh(tour)
    
    update_data = {"title": "Hacked Title"}
    
    response = await client.put(
        f"/api/v1/tours/{tour.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_tour_not_found(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test updating a non-existent tour."""
    token = owner_with_token["token"]
    
    update_data = {"title": "Updated Title"}
    
    response = await client.put(
        "/api/v1/tours/99999",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_get_agency_tours(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test getting all tours for an agency."""
    tour1 = Tour(
        agency_id=tours_agency.id,
        title="City Walking Tour",
        description="Explore the downtown",
        price=Decimal("29.99"),
        capacity=15,
        country="Argentina",
        locality="Buenos Aires",
        place_id="Place1",
        postal_code="C1002",
        additional_info="Meeting point 1",
        formatted_address="Address 1",
        latitude=-34.6083,
        longitude=-58.3712,
    )
    tour2 = Tour(
        agency_id=tours_agency.id,
        title="Food Tour",
        description="Taste local cuisine",
        price=Decimal("45.00"),
        capacity=10,
        country="Argentina",
        locality="Buenos Aires",
        place_id="Place2",
        postal_code="C1010",
        additional_info="Meeting point 2",
        formatted_address="Address 2",
        latitude=-34.6100,
        longitude=-58.3800,
    )
    db_session.add_all([tour1, tour2])
    await db_session.commit()
    
    response = await client.get(f"/api/v1/tours/agency/{tours_agency.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [t["title"] for t in data]
    assert "City Walking Tour" in titles
    assert "Food Tour" in titles


@pytest.mark.asyncio
async def test_get_agency_tours_empty(
    client: AsyncClient, tours_agency, db_session: AsyncSession
):
    """Test getting tours for an agency with no tours."""
    response = await client.get(f"/api/v1/tours/agency/{tours_agency.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0
