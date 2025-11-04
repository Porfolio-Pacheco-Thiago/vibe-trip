"""Tests for establishment GET endpoints with field filtering."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.establishment_types import EstablishmentType
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.establishment import Establishment


@pytest.mark.asyncio
async def test_get_establishment_by_id_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a specific establishment can be retrieved by ID.
    
    Acceptance criteria:
    - Debe haber un endpoint GET de establishments para obtener un establecimiento recibiendo el ID
    """
    # Create an establishment with all fields
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
        contact_phone="+54 11 1234-5678",
        contact_email="contact@restaurant.com",
        social_networks=["https://facebook.com/restaurant", "https://instagram.com/restaurant"],
        website="https://restaurant.com",
        description="A great restaurant",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Piso 5, Apartamento B",
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
        type=EstablishmentType.RESTAURANTE,
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Get the establishment
    response = await client.get(f"/api/v1/establishments/{establishment.id}")

    assert response.status_code == 200
    data = response.json()
    
    # Verify all fields are returned
    assert data["id"] == establishment.id
    assert data["email"] == "restaurant@example.com"
    assert data["name"] == "Test Restaurant"
    assert data["contact_phone"] == "+54 11 1234-5678"
    assert data["contact_email"] == "contact@restaurant.com"
    assert data["social_networks"] == ["https://facebook.com/restaurant", "https://instagram.com/restaurant"]
    assert data["website"] == "https://restaurant.com"
    assert data["description"] == "A great restaurant"
    assert data["country"] == "Argentina"
    assert data["locality"] == "Buenos Aires"
    assert data["place_id"] == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert data["postal_code"] == "C1426"
    assert data["additional_info"] == "Piso 5, Apartamento B"
    assert data["formatted_address"] == "Av. Santa Fe 1860, Buenos Aires"
    assert data["latitude"] == -34.5956
    assert data["longitude"] == -58.3964
    assert data["type"] == EstablishmentType.RESTAURANTE.value


@pytest.mark.asyncio
async def test_get_establishment_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that requesting a non-existent establishment returns 404."""
    # Request non-existent establishment
    response = await client.get("/api/v1/establishments/99999")

    assert response.status_code == 404
    assert "Establecimiento no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_get_establishment_no_authentication_required(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that the endpoint is publicly accessible without authentication."""
    # Create an establishment
    establishment = Establishment(
        email="public@example.com",
        hashed_password=hash_password("password123"),
        name="Public Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Request WITHOUT authentication token
    response = await client.get(f"/api/v1/establishments/{establishment.id}")

    assert response.status_code == 200
    assert response.json()["name"] == "Public Restaurant"


@pytest.mark.asyncio
async def test_get_establishment_with_specific_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that only specific fields are returned when requested.
    
    Acceptance criteria:
    - Los endpoints deben poder recibir ciertos campos en el request y devolver sólo esos
    """
    # Create an establishment
    establishment = Establishment(
        email="filter@example.com",
        hashed_password=hash_password("password123"),
        name="Filter Test Restaurant",
        contact_phone="+54 11 9999-9999",
        description="Test description",
        country="Argentina",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Request only specific fields
    response = await client.get(
        f"/api/v1/establishments/{establishment.id}",
        params={"fields": ["name", "country"]}
    )

    assert response.status_code == 200
    data = response.json()
    
    # id and email are always included
    assert "id" in data
    assert "email" in data
    
    # Requested fields should be present
    assert "name" in data
    assert "country" in data
    assert data["name"] == "Filter Test Restaurant"
    assert data["country"] == "Argentina"
    
    # Other fields should NOT be present (set to None by Pydantic)
    assert data["contact_phone"] is None
    assert data["description"] is None


@pytest.mark.asyncio
async def test_get_establishment_with_single_field(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a single field can be requested."""
    establishment = Establishment(
        email="single@example.com",
        hashed_password=hash_password("password123"),
        name="Single Field Test",
        description="This is a description",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Request only name field
    response = await client.get(
        f"/api/v1/establishments/{establishment.id}",
        params={"fields": ["name"]}
    )

    assert response.status_code == 200
    data = response.json()
    
    assert data["id"] == establishment.id
    assert data["email"] == "single@example.com"
    assert data["name"] == "Single Field Test"
    assert data["description"] is None


@pytest.mark.asyncio
async def test_list_all_establishments_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all establishments can be retrieved.
    
    Acceptance criteria:
    - Debe haber un endpoint GET de establishments para obtener todos los establecimientos de la base de datos
    """
    # Create multiple establishments
    establishment1 = Establishment(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant 1",
        type=EstablishmentType.RESTAURANTE,
    )
    establishment2 = Establishment(
        email="hotel@example.com",
        hashed_password=hash_password("password123"),
        name="Hotel 1",
        type=EstablishmentType.HOSPEDAJE,
    )
    establishment3 = Establishment(
        email="activity@example.com",
        hashed_password=hash_password("password123"),
        name="Activity 1",
        type=EstablishmentType.ACTIVIDAD,
    )
    
    db_session.add_all([establishment1, establishment2, establishment3])
    await db_session.commit()

    # Get all establishments
    response = await client.get("/api/v1/establishments")

    assert response.status_code == 200
    data = response.json()
    
    assert len(data) == 3
    
    # Verify all establishments are present
    names = [e["name"] for e in data]
    assert "Restaurant 1" in names
    assert "Hotel 1" in names
    assert "Activity 1" in names


@pytest.mark.asyncio
async def test_list_establishments_empty(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an empty list is returned when no establishments exist."""
    # Get all establishments (none exist)
    response = await client.get("/api/v1/establishments")

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_establishments_no_authentication_required(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that listing establishments is publicly accessible."""
    establishment = Establishment(
        email="public@example.com",
        hashed_password=hash_password("password123"),
        name="Public Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()

    # Request WITHOUT authentication token
    response = await client.get("/api/v1/establishments")

    assert response.status_code == 200
    assert len(response.json()) == 1


@pytest.mark.asyncio
async def test_list_establishments_with_specific_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that only specific fields are returned for all establishments.
    
    Acceptance criteria:
    - Los endpoints deben poder recibir ciertos campos en el request y devolver sólo esos
    """
    # Create establishments
    establishment1 = Establishment(
        email="filter1@example.com",
        hashed_password=hash_password("password123"),
        name="Filter Restaurant 1",
        country="Argentina",
        locality="Buenos Aires",
        contact_phone="+54 11 1111-1111",
    )
    establishment2 = Establishment(
        email="filter2@example.com",
        hashed_password=hash_password("password123"),
        name="Filter Restaurant 2",
        country="Uruguay",
        locality="Montevideo",
        contact_phone="+598 2 222-2222",
    )
    
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()

    # Request only specific fields
    response = await client.get(
        "/api/v1/establishments",
        params={"fields": ["name", "country"]}
    )

    assert response.status_code == 200
    data = response.json()
    
    assert len(data) == 2
    
    for establishment_data in data:
        # id and email are always included
        assert "id" in establishment_data
        assert "email" in establishment_data
        
        # Requested fields should be present
        assert "name" in establishment_data
        assert "country" in establishment_data
        
        # Other fields should NOT be present (set to None)
        assert establishment_data["contact_phone"] is None
        assert establishment_data["locality"] is None


@pytest.mark.asyncio
async def test_list_establishments_with_location_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location fields can be selectively retrieved."""
    establishment = Establishment(
        email="location@example.com",
        hashed_password=hash_password("password123"),
        name="Location Test",
        country="Argentina",
        locality="Buenos Aires",
        latitude=-34.5956,
        longitude=-58.3964,
        formatted_address="Av. Santa Fe 1860, Buenos Aires",
    )
    db_session.add(establishment)
    await db_session.commit()

    # Request location-related fields
    response = await client.get(
        "/api/v1/establishments",
        params={"fields": ["name", "latitude", "longitude", "formatted_address"]}
    )

    assert response.status_code == 200
    data = response.json()
    
    assert len(data) == 1
    establishment_data = data[0]
    
    assert establishment_data["name"] == "Location Test"
    assert establishment_data["latitude"] == -34.5956
    assert establishment_data["longitude"] == -58.3964
    assert establishment_data["formatted_address"] == "Av. Santa Fe 1860, Buenos Aires"
    
    # Fields not requested should be None
    assert establishment_data["country"] is None
    assert establishment_data["locality"] is None


@pytest.mark.asyncio
async def test_get_establishment_returns_all_fields_by_default(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all fields are returned when no fields parameter is provided.
    
    Acceptance criteria:
    - debe devolver todos los campos si no se especifica nada
    """
    establishment = Establishment(
        email="default@example.com",
        hashed_password=hash_password("password123"),
        name="Default Test",
        contact_phone="+54 11 5555-5555",
        description="Full data",
        country="Chile",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Request without fields parameter
    response = await client.get(f"/api/v1/establishments/{establishment.id}")

    assert response.status_code == 200
    data = response.json()
    
    # All fields should be present
    assert data["id"] == establishment.id
    assert data["email"] == "default@example.com"
    assert data["name"] == "Default Test"
    assert data["contact_phone"] == "+54 11 5555-5555"
    assert data["description"] == "Full data"
    assert data["country"] == "Chile"


@pytest.mark.asyncio
async def test_list_establishments_returns_all_fields_by_default(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all fields are returned for all establishments when no fields parameter is provided.
    
    Acceptance criteria:
    - debe devolver todos los campos si no se especifica nada
    """
    establishment = Establishment(
        email="listdefault@example.com",
        hashed_password=hash_password("password123"),
        name="List Default Test",
        contact_phone="+54 11 6666-6666",
        description="Complete data",
        website="https://example.com",
    )
    db_session.add(establishment)
    await db_session.commit()

    # Request without fields parameter
    response = await client.get("/api/v1/establishments")

    assert response.status_code == 200
    data = response.json()
    
    assert len(data) == 1
    establishment_data = data[0]
    
    # All fields should be present
    assert establishment_data["email"] == "listdefault@example.com"
    assert establishment_data["name"] == "List Default Test"
    assert establishment_data["contact_phone"] == "+54 11 6666-6666"
    assert establishment_data["description"] == "Complete data"
    assert establishment_data["website"] == "https://example.com"


@pytest.mark.asyncio
async def test_get_establishment_with_null_optional_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that establishments with null optional fields are handled correctly."""
    establishment = Establishment(
        email="minimal@example.com",
        hashed_password=hash_password("password123"),
        name="Minimal Restaurant",
        # All other fields are null
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    response = await client.get(f"/api/v1/establishments/{establishment.id}")

    assert response.status_code == 200
    data = response.json()
    
    assert data["id"] == establishment.id
    assert data["email"] == "minimal@example.com"
    assert data["name"] == "Minimal Restaurant"
    assert data["contact_phone"] is None
    assert data["contact_email"] is None
    assert data["social_networks"] is None
    assert data["website"] is None
    assert data["description"] is None


@pytest.mark.asyncio
async def test_list_establishments_with_mixed_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test listing establishments where some have complete data and others have minimal data."""
    establishment1 = Establishment(
        email="complete@example.com",
        hashed_password=hash_password("password123"),
        name="Complete Restaurant",
        contact_phone="+54 11 7777-7777",
        description="Full description",
        country="Argentina",
        type=EstablishmentType.RESTAURANTE,
    )
    establishment2 = Establishment(
        email="minimal@example.com",
        hashed_password=hash_password("password123"),
        name="Minimal Restaurant",
        # Minimal data
    )
    
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()

    response = await client.get("/api/v1/establishments")

    assert response.status_code == 200
    data = response.json()
    
    assert len(data) == 2
    
    # Find each establishment in the response
    complete = next(e for e in data if e["email"] == "complete@example.com")
    minimal = next(e for e in data if e["email"] == "minimal@example.com")
    
    # Verify complete establishment has all data
    assert complete["contact_phone"] == "+54 11 7777-7777"
    assert complete["description"] == "Full description"
    assert complete["country"] == "Argentina"
    assert complete["type"] == EstablishmentType.RESTAURANTE.value
    
    # Verify minimal establishment has nulls
    assert minimal["contact_phone"] is None
    assert minimal["description"] is None
    assert minimal["country"] is None
    assert minimal["type"] is None
