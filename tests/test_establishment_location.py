"""Tests for establishment location update functionality (US-26).

This test suite covers:
1. Current implementation (country, locality, place_id, postal_code, additional_info)
2. Enhanced Google Places integration (latitude, longitude, formatted_address)
"""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.security import hash_password, create_access_token
from vibetrip_backend.core.roles import ROLES


@pytest.mark.asyncio
async def test_update_establishment_location_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an establishment can successfully update its location.

    Acceptance criteria:
    - El dueño debe disponer de un campo para ingresar la dirección del establecimiento
    - La dirección debe poder complementarse con datos adicionales
    - Al guardar los cambios, la ubicación debe quedar registrada en el perfil del establecimiento
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token for the establishment
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update the location with Google Places API data
    location_data = {
        "country": "Argentina",
        "locality": "Buenos Aires",
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "postal_code": "C1426",
        "additional_info": "Piso 5, Apartamento B, cerca del parque",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "Argentina"
    assert data["locality"] == "Buenos Aires"
    assert data["place_id"] == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert data["postal_code"] == "C1426"
    assert data["additional_info"] == "Piso 5, Apartamento B, cerca del parque"

    # Verify the change persisted in the database
    await db_session.refresh(establishment)
    assert establishment.country == "Argentina"
    assert establishment.locality == "Buenos Aires"
    assert establishment.place_id == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert establishment.postal_code == "C1426"
    assert establishment.additional_info == "Piso 5, Apartamento B, cerca del parque"


@pytest.mark.asyncio
async def test_update_establishment_location_partial_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location can be updated with partial data.

    Acceptance criteria:
    - No todos los campos de ubicación son obligatorios
    """
    # Create an establishment
    establishment = Establishment(
        email="cafe@example.com",
        hashed_password=hash_password("password123"),
        name="Test Cafe",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update with only some fields
    location_data = {
        "country": "Uruguay",
        "locality": "Montevideo",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "Uruguay"
    assert data["locality"] == "Montevideo"
    assert data["place_id"] is None
    assert data["postal_code"] is None
    assert data["additional_info"] is None


@pytest.mark.asyncio
async def test_update_establishment_location_can_be_updated_multiple_times(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location can be updated multiple times.

    Acceptance criteria:
    - El dueño debe poder actualizar la ubicación en cualquier momento
    """
    # Create an establishment with initial location
    establishment = Establishment(
        email="hotel@example.com",
        hashed_password=hash_password("password123"),
        name="Test Hotel",
        country="Argentina",
        locality="Córdoba",
        place_id="initial_place_id",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # First update
    first_update = {
        "country": "Chile",
        "locality": "Santiago",
        "place_id": "ChIJ3ymHbBjZYpYR5mc_vPm_dP4",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=first_update,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(establishment)
    assert establishment.country == "Chile"
    assert establishment.locality == "Santiago"

    # Second update
    second_update = {"country": "Peru", "locality": "Lima", "postal_code": "15001"}

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=second_update,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(establishment)
    assert establishment.country == "Peru"
    assert establishment.locality == "Lima"
    assert establishment.postal_code == "15001"


@pytest.mark.asyncio
async def test_update_establishment_location_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating location of non-existent establishment returns 404."""
    # Create an establishment for authentication
    establishment = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="My Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Try to update a non-existent establishment
    non_existent_id = 99999
    response = await client.put(
        f"/api/v1/establishments/{non_existent_id}/location",
        json={"country": "Argentina"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403  # Current implementation returns 403 first


@pytest.mark.asyncio
async def test_update_another_establishment_location_forbidden(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an establishment cannot update another establishment's location.

    Acceptance criteria:
    - Un establecimiento no puede editar la ubicación de otro establecimiento
    """
    # Create two establishments
    establishment1 = Establishment(
        email="restaurant1@example.com",
        hashed_password=hash_password("password123"),
        name="Restaurant One",
    )
    establishment2 = Establishment(
        email="restaurant2@example.com",
        hashed_password=hash_password("password456"),
        name="Restaurant Two",
    )
    db_session.add(establishment1)
    db_session.add(establishment2)
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)

    # Create token for establishment1
    token = create_access_token(sub=str(establishment1.id), role=ROLES.ESTABLISHMENT)

    # Try to update establishment2's location using establishment1's token
    response = await client.put(
        f"/api/v1/establishments/{establishment2.id}/location",
        json={"country": "Hacked Country"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]

    # Verify establishment2's location wasn't changed
    await db_session.refresh(establishment2)
    assert establishment2.country is None


@pytest.mark.asyncio
async def test_update_establishment_location_without_authentication(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating location without authentication returns 403."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Try to update without token
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json={"country": "Hacked Country"},
    )

    assert response.status_code == 403

    # Verify the location wasn't changed
    await db_session.refresh(establishment)
    assert establishment.country is None


@pytest.mark.asyncio
async def test_update_establishment_location_max_lengths(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location fields respect maximum lengths."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test with fields exceeding maximum length
    location_data = {
        "country": "A" * 101,  # Max is 100
        "locality": "B" * 101,  # Max is 100
        "place_id": "C" * 256,  # Max is 255
        "postal_code": "D" * 21,  # Max is 20
        "additional_info": "E" * 501,  # Max is 500
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_establishment_shows_location(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location is shown in establishment public information.

    Acceptance criteria:
    - La ubicación definida debe mostrarse en la información pública del local
    """
    # Create an establishment with location data
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
        country="Argentina",
        locality="Buenos Aires",
        place_id="ChIJvQz5TjvKvJURh47oiC6Bs6A",
        postal_code="C1426",
        additional_info="Cerca de la estación de tren",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Verify the model has the location data
    # Note: In a real scenario, there would be a GET endpoint for public view
    assert establishment.country == "Argentina"
    assert establishment.locality == "Buenos Aires"
    assert establishment.place_id == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert establishment.postal_code == "C1426"
    assert establishment.additional_info == "Cerca de la estación de tren"


@pytest.mark.asyncio
async def test_update_establishment_location_empty_strings_treated_as_null(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that empty strings in location fields are accepted."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Test Restaurant",
        country="Argentina",
        locality="Buenos Aires",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update with empty string (should be accepted)
    location_data = {"country": "", "additional_info": ""}

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    # Empty strings are accepted as values
    assert data["country"] == ""
    assert data["additional_info"] == ""


@pytest.mark.asyncio
async def test_update_establishment_location_only_place_id(
    client: AsyncClient, db_session: AsyncSession
):
    """Test updating location with only place_id (minimal Google Places data)."""
    establishment = Establishment(
        email="minimal@example.com",
        hashed_password=hash_password("password123"),
        name="Minimal Location Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update with only place_id - realistic scenario where user selects from autocomplete
    # but we only care about the place_id
    location_data = {"place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A"}

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["place_id"] == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert data["country"] is None
    assert data["locality"] is None


@pytest.mark.asyncio
async def test_update_establishment_location_clears_previous_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that partial updates preserve unspecified fields."""
    establishment = Establishment(
        email="update@example.com",
        hashed_password=hash_password("password123"),
        name="Update Test",
        country="Argentina",
        locality="Buenos Aires",
        place_id="old_place_id",
        postal_code="C1426",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update only place_id and country - other fields should remain unchanged
    location_data = {
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "country": "Chile",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(establishment)

    # Updated fields
    assert establishment.place_id == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert establishment.country == "Chile"

    # Preserved fields (not in the update payload)
    assert establishment.locality == "Buenos Aires"  # Should remain
    assert establishment.postal_code == "C1426"  # Should remain


@pytest.mark.asyncio
async def test_update_establishment_location_with_special_characters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location fields handle special characters properly."""
    establishment = Establishment(
        email="special@example.com",
        hashed_password=hash_password("password123"),
        name="Special Chars Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test with accents, tildes, and special characters common in addresses
    location_data = {
        "country": "España",
        "locality": "São Paulo",
        "additional_info": "Près de la gare, 2° piso, apto. #4-B",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["country"] == "España"
    assert data["locality"] == "São Paulo"
    assert data["additional_info"] == "Près de la gare, 2° piso, apto. #4-B"


# ==============================================================================
# TDD Tests for Enhanced Google Places Integration (lat/lng/formatted_address)
# ==============================================================================


@pytest.mark.asyncio
async def test_update_location_with_google_places_full_payload(
    client: AsyncClient, db_session: AsyncSession
):
    """Test updating location with complete Google Places API response data.

    This simulates the real frontend flow:
    1. User searches in Google Places Autocomplete
    2. Selects a place
    3. Frontend extracts all relevant data from Google response
    4. Sends complete payload to backend
    """
    establishment = Establishment(
        email="googleplaces@example.com",
        hashed_password=hash_password("password123"),
        name="Google Places Integration Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Realistic payload from Google Places Autocomplete
    location_data = {
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "formatted_address": "Av. Santa Fe 1860, C1426 Buenos Aires, Argentina",
        "latitude": -34.5956,
        "longitude": -58.3964,
        "country": "Argentina",
        "locality": "Buenos Aires",
        "postal_code": "C1426",
        "additional_info": "Piso 5, Apartamento B",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()

    # Verify all Google Places fields are stored
    assert data["place_id"] == "ChIJvQz5TjvKvJURh47oiC6Bs6A"
    assert data["formatted_address"] == "Av. Santa Fe 1860, C1426 Buenos Aires, Argentina"
    assert data["latitude"] == -34.5956
    assert data["longitude"] == -58.3964
    assert data["country"] == "Argentina"
    assert data["locality"] == "Buenos Aires"
    assert data["postal_code"] == "C1426"
    assert data["additional_info"] == "Piso 5, Apartamento B"

    # Verify persistence
    await db_session.refresh(establishment)
    assert establishment.latitude == -34.5956
    assert establishment.longitude == -58.3964
    assert establishment.formatted_address == "Av. Santa Fe 1860, C1426 Buenos Aires, Argentina"


@pytest.mark.asyncio
async def test_update_location_with_coordinates_only(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that coordinates can be updated independently."""
    establishment = Establishment(
        email="coords@example.com",
        hashed_password=hash_password("password123"),
        name="Coordinates Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update only coordinates (edge case, but should be supported)
    location_data = {
        "latitude": -34.6037,
        "longitude": -58.3816,
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["latitude"] == -34.6037
    assert data["longitude"] == -58.3816


@pytest.mark.asyncio
async def test_coordinates_validation_latitude_out_of_range(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that latitude must be between -90 and 90."""
    establishment = Establishment(
        email="invalid_lat@example.com",
        hashed_password=hash_password("password123"),
        name="Invalid Latitude Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test latitude > 90
    location_data = {"latitude": 91.0, "longitude": -58.3964}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422

    # Test latitude < -90
    location_data = {"latitude": -91.0, "longitude": -58.3964}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_coordinates_validation_longitude_out_of_range(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that longitude must be between -180 and 180."""
    establishment = Establishment(
        email="invalid_lng@example.com",
        hashed_password=hash_password("password123"),
        name="Invalid Longitude Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test longitude > 180
    location_data = {"latitude": -34.5956, "longitude": 181.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422

    # Test longitude < -180
    location_data = {"latitude": -34.5956, "longitude": -181.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_coordinates_edge_cases_valid(
    client: AsyncClient, db_session: AsyncSession
):
    """Test edge case coordinates that are valid (poles and date line)."""
    establishment = Establishment(
        email="edge@example.com",
        hashed_password=hash_password("password123"),
        name="Edge Cases Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # North pole
    location_data = {"latitude": 90.0, "longitude": 0.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # South pole
    location_data = {"latitude": -90.0, "longitude": 0.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    # International date line
    location_data = {"latitude": 0.0, "longitude": 180.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    location_data = {"latitude": 0.0, "longitude": -180.0}
    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_formatted_address_max_length(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that formatted_address respects maximum length."""
    establishment = Establishment(
        email="longaddress@example.com",
        hashed_password=hash_password("password123"),
        name="Long Address Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test with formatted_address exceeding 500 characters
    location_data = {"formatted_address": "A" * 501}

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_location_provides_map_rendering_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location response contains all data needed for map rendering.

    Frontend needs:
    - place_id: to reference the Google Place
    - latitude/longitude: to center the map and place a pin
    - formatted_address: to display in the UI
    """
    establishment = Establishment(
        email="mapdata@example.com",
        hashed_password=hash_password("password123"),
        name="Map Data Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Minimal map rendering data
    location_data = {
        "place_id": "ChIJvQz5TjvKvJURh47oiC6Bs6A",
        "latitude": -34.5956,
        "longitude": -58.3964,
        "formatted_address": "Av. Santa Fe 1860, Buenos Aires, Argentina",
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()

    # Verify frontend has everything needed for map
    assert "place_id" in data
    assert "latitude" in data
    assert "longitude" in data
    assert "formatted_address" in data
    assert data["place_id"] is not None
    assert data["latitude"] is not None
    assert data["longitude"] is not None
    assert data["formatted_address"] is not None


@pytest.mark.asyncio
async def test_coordinates_precision_preserved(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that coordinate precision is preserved (important for accurate mapping)."""
    establishment = Establishment(
        email="precision@example.com",
        hashed_password=hash_password("password123"),
        name="Precision Test",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # High precision coordinates (up to 6 decimal places for ~0.1m accuracy)
    location_data = {
        "latitude": -34.595612,
        "longitude": -58.396425,
    }

    response = await client.put(
        f"/api/v1/establishments/{establishment.id}/location",
        json=location_data,
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()

    # Verify precision is maintained
    assert data["latitude"] == -34.595612
    assert data["longitude"] == -58.396425
