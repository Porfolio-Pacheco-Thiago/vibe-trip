"""Tests for tours agency POST/PUT endpoints."""

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.owner import Owner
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
    
    # Create access token
    token = create_access_token(sub=str(owner.id), role=ROLES.OWNER)
    
    return {"owner": owner, "token": token}


@pytest.mark.asyncio
async def test_create_tours_agency_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test creating a tours agency with valid data."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
    agency_data = {
        "owner_id": owner.id,
        "title": "Test Tours Agency",
        "description": "Adventure tours and experiences",
        "contact_email": "agency@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 3",
        "formatted_address": "Av. Corrientes 1234, Buenos Aires",
        "latitude": -34.6037,
        "longitude": -58.3816,
    }
    
    response = await client.post(
        "/api/v1/tours-agencies/",
        json=agency_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Test Tours Agency"
    assert data["description"] == "Adventure tours and experiences"
    assert data["owner_id"] == owner.id
    assert data["latitude"] == -34.6037
    assert data["longitude"] == -58.3816


@pytest.mark.asyncio
async def test_create_tours_agency_unauthorized(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a tours agency without authentication fails."""
    owner = owner_with_token["owner"]
    
    agency_data = {
        "owner_id": owner.id,
        "title": "Test Tours Agency",
        "description": "Adventure tours",
        "contact_email": "agency@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 3",
        "formatted_address": "Av. Corrientes 1234, Buenos Aires",
        "latitude": -34.6037,
        "longitude": -58.3816,
    }
    
    response = await client.post("/api/v1/tours-agencies/", json=agency_data)
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_create_tours_agency_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that creating a tours agency for another owner fails."""
    token = owner_with_token["token"]
    
    # Create another owner
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    agency_data = {
        "owner_id": other_owner.id,  # Different owner
        "title": "Test Tours Agency",
        "description": "Adventure tours",
        "contact_email": "agency@example.com",
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Floor 3",
        "formatted_address": "Av. Corrientes 1234, Buenos Aires",
        "latitude": -34.6037,
        "longitude": -58.3816,
    }
    
    response = await client.post(
        "/api/v1/tours-agencies/",
        json=agency_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_tours_agency_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting a tours agency by ID."""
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
    
    response = await client.get(f"/api/v1/tours-agencies/{agency.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == agency.id
    assert data["title"] == "Test Tours Agency"
    assert data["owner_id"] == owner.id


@pytest.mark.asyncio
async def test_get_tours_agency_not_found(client: AsyncClient):
    """Test getting a non-existent tours agency."""
    response = await client.get("/api/v1/tours-agencies/99999")
    
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_tours_agency_success(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test updating tours agency basic attributes."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
    agency = ToursAgency(
        owner_id=owner.id,
        title="Original Title",
        description="Original description",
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
    
    update_data = {
        "title": "Updated Title",
        "description": "Updated description",
        "contact_phone": "+54 11 8888-8888",
        "website": "https://newagency.com",
    }
    
    response = await client.put(
        f"/api/v1/tours-agencies/{agency.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["title"] == "Updated Title"
    assert data["description"] == "Updated description"
    assert data["contact_phone"] == "+54 11 8888-8888"
    assert data["website"] == "https://newagency.com"


@pytest.mark.asyncio
async def test_update_tours_agency_unauthorized(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that updating a tours agency without authentication fails."""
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
    
    update_data = {"title": "Updated Title"}
    
    response = await client.put(
        f"/api/v1/tours-agencies/{agency.id}",
        json=update_data
    )
    
    assert response.status_code in [401, 403]  # Can be 401 or 403 depending on FastAPI security


@pytest.mark.asyncio
async def test_update_tours_agency_wrong_owner(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test that updating another owner's tours agency fails."""
    token = owner_with_token["token"]
    
    # Create another owner and their agency
    other_owner = Owner(
        email="other@example.com",
        hashed_password=hash_password("password123!"),
        name="Other Owner",
        is_verified=True,
    )
    db_session.add(other_owner)
    await db_session.commit()
    await db_session.refresh(other_owner)
    
    agency = ToursAgency(
        owner_id=other_owner.id,
        title="Other's Agency",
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
    
    update_data = {"title": "Hacked Title"}
    
    response = await client.put(
        f"/api/v1/tours-agencies/{agency.id}",
        json=update_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_tours_agency_location(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test updating tours agency location."""
    owner = owner_with_token["owner"]
    token = owner_with_token["token"]
    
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
    
    location_data = {
        "country": "Uruguay",
        "locality": "Montevideo",
        "place_id": "NewPlaceID",
        "postal_code": "11000",
        "latitude": -34.9011,
        "longitude": -56.1645,
        "formatted_address": "Nueva Dirección, Montevideo",
        "additional_info": "Oficina 5",
    }
    
    response = await client.put(
        f"/api/v1/tours-agencies/{agency.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "Uruguay"
    assert data["locality"] == "Montevideo"
    assert data["latitude"] == -34.9011
    assert data["longitude"] == -56.1645


@pytest.mark.asyncio
async def test_get_owner_tours_agencies(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting all tours agencies for an owner."""
    owner = owner_with_token["owner"]
    
    # Create multiple tours agencies
    agency1 = ToursAgency(
        owner_id=owner.id,
        title="Agency 1",
        description="First agency",
        contact_email="agency1@example.com",
        country="Argentina",
        locality="Buenos Aires",
        place_id="Place1",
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
        locality="Mendoza",
        place_id="Place2",
        postal_code="M5500",
        additional_info="Floor 2",
        formatted_address="Address 2",
        latitude=-32.8895,
        longitude=-68.8458,
    )
    db_session.add_all([agency1, agency2])
    await db_session.commit()
    
    # Get all tours agencies for the owner
    response = await client.get(f"/api/v1/tours-agencies/owner/{owner.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
    titles = [a["title"] for a in data]
    assert "Agency 1" in titles
    assert "Agency 2" in titles


@pytest.mark.asyncio
async def test_get_owner_tours_agencies_empty(
    client: AsyncClient, owner_with_token, db_session: AsyncSession
):
    """Test getting tours agencies for an owner with no agencies."""
    owner = owner_with_token["owner"]
    
    response = await client.get(f"/api/v1/tours-agencies/owner/{owner.id}")
    
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 0
