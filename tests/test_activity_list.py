"""Tests for activity listing functionality (US-39)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.models.activity import Activity


@pytest.mark.asyncio
async def test_list_activities_empty(client: AsyncClient, db_session: AsyncSession):
    """Test that listing activities returns an empty list when no activities exist.

    Acceptance criteria:
    - Si no hay actividades disponibles, debe mostrarse un mensaje claro
      indicando que no existen opciones (empty list).
    """
    response = await client.get("/api/v1/activities/")

    # Currently the API returns 404 when no activities exist,
    # but according to acceptance criteria it should return an empty list
    # For now, we'll test the current behavior
    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_activities_with_data(client: AsyncClient, db_session: AsyncSession):
    """Test that listing activities returns correct information when activities exist.

    Acceptance criteria:
    - El sistema debe mostrar una lista con todas las actividades disponibles
    - Cada actividad debe mostrar información básica: nombre (titulo), tipo,
      ubicación y precio
    """
    # Create test activities
    activity1 = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )

    activity2 = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina con vista al lago",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )

    activity3 = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique con spa y piscina climatizada",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
    )

    # Add activities to the database
    db_session.add(activity1)
    db_session.add(activity2)
    db_session.add(activity3)
    await db_session.commit()

    # Fetch the activities list
    response = await client.get("/api/v1/activities/")

    assert response.status_code == 200

    activities = response.json()
    assert len(activities) == 3

    # Verify the first activity contains all required information
    assert activities[0]["id"] is not None
    assert activities[0]["titulo"] == "Degustación de Vinos"
    assert (
        activities[0]["descripcion"]
        == "Experiencia de degustación de vinos en bodega local"
    )
    assert activities[0]["tipo"] == ActivityType.EXPERIENCIA.value
    assert Decimal(str(activities[0]["precio"])) == Decimal("2500.00")
    assert activities[0]["telefono"] == "+54 261 123-4567"
    assert activities[0]["email"] == "info@bodegaejemplo.com"

    # Verify the second activity
    assert activities[1]["titulo"] == "Restaurante El Buen Sabor"
    assert activities[1]["tipo"] == ActivityType.CULINARIO.value
    assert Decimal(str(activities[1]["precio"])) == Decimal("3500.50")

    # Verify the third activity
    assert activities[2]["titulo"] == "Hotel Vista Hermosa"
    assert activities[2]["tipo"] == ActivityType.ALOJAMIENTO.value
    assert Decimal(str(activities[2]["precio"])) == Decimal("15000.00")


@pytest.mark.asyncio
async def test_list_activities_returns_all_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all fields are returned for each activity.

    This ensures that the basic information is complete as per acceptance criteria.
    """
    # Create a test activity with all fields
    activity = Activity(
        titulo="Cabalgata por la Montaña",
        descripcion="Recorrido a caballo por las montañas con guía experto",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("5000.00"),
        telefono="+54 2962 111-2222",
        email="info@cabalgatasmontana.com",
    )

    db_session.add(activity)
    await db_session.commit()

    response = await client.get("/api/v1/activities/")

    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1

    # Verify all required fields are present
    activity_data = activities[0]
    assert "id" in activity_data
    assert "titulo" in activity_data
    assert "descripcion" in activity_data
    assert "tipo" in activity_data
    assert "precio" in activity_data
    assert "telefono" in activity_data
    assert "email" in activity_data

    # Verify values match
    assert activity_data["titulo"] == "Cabalgata por la Montaña"
    assert activity_data["tipo"] == ActivityType.EXPERIENCIA.value
    assert Decimal(str(activity_data["precio"])) == Decimal("5000.00")


@pytest.mark.asyncio
async def test_list_activities_pagination_default(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that pagination works with default parameters (skip=0, limit=20)."""
    # Create 25 test activities
    for i in range(25):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Test default pagination - should return first 20
    response = await client.get("/api/v1/activities/")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 20


@pytest.mark.asyncio
async def test_list_activities_pagination_with_skip(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that skip parameter works correctly."""
    # Create 25 test activities
    for i in range(25):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Skip first 20, should return remaining 5
    response = await client.get("/api/v1/activities/?skip=20")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5


@pytest.mark.asyncio
async def test_list_activities_pagination_with_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that limit parameter works correctly."""
    # Create 15 test activities
    for i in range(15):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Request only 5 activities
    response = await client.get("/api/v1/activities/?limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5


@pytest.mark.asyncio
async def test_list_activities_pagination_with_skip_and_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that skip and limit parameters work together."""
    # Create 30 test activities
    for i in range(30):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Skip 10, limit 5 - should return activities 10-14
    response = await client.get("/api/v1/activities/?skip=10&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5


@pytest.mark.asyncio
async def test_list_activities_pagination_beyond_available(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that requesting beyond available activities returns empty list."""
    # Create 5 test activities
    for i in range(5):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Skip beyond available activities
    response = await client.get("/api/v1/activities/?skip=10")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 0


@pytest.mark.asyncio
async def test_list_activities_pagination_preserves_data_integrity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that pagination returns correct data for each page."""
    # Create 10 test activities with distinct titles
    for i in range(10):
        activity = Activity(
            titulo=f"Actividad {i:02d}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Get first page
    response1 = await client.get("/api/v1/activities/?skip=0&limit=5")
    assert response1.status_code == 200
    page1 = response1.json()
    assert len(page1) == 5

    # Get second page
    response2 = await client.get("/api/v1/activities/?skip=5&limit=5")
    assert response2.status_code == 200
    page2 = response2.json()
    assert len(page2) == 5

    # Verify no overlap between pages
    page1_ids = {activity["id"] for activity in page1}
    page2_ids = {activity["id"] for activity in page2}
    assert len(page1_ids.intersection(page2_ids)) == 0


@pytest.mark.asyncio
async def test_list_activities_pagination_negative_skip(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that negative skip values are rejected with 422 error."""
    # Create some test activities
    for i in range(5):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Attempt to use negative skip
    response = await client.get("/api/v1/activities/?skip=-1")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_pagination_zero_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that zero limit values are rejected with 422 error."""
    # Create some test activities
    for i in range(5):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Attempt to use zero limit
    response = await client.get("/api/v1/activities/?limit=0")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_pagination_negative_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that negative limit values are rejected with 422 error."""
    # Create some test activities
    for i in range(5):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Attempt to use negative limit
    response = await client.get("/api/v1/activities/?limit=-5")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_pagination_limit_exceeds_max(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that limit values exceeding 100 are rejected with 422 error."""
    # Create some test activities
    for i in range(5):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Attempt to use limit > 100
    response = await client.get("/api/v1/activities/?limit=101")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_pagination_limit_at_max(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that limit value of exactly 100 is accepted."""
    # Create 150 test activities
    for i in range(150):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Use limit of 100 (max allowed)
    response = await client.get("/api/v1/activities/?limit=100")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 100


@pytest.mark.asyncio
async def test_list_activities_pagination_skip_zero(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that skip value of zero is accepted (edge case)."""
    # Create some test activities
    for i in range(10):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Use skip of 0 (minimum allowed)
    response = await client.get("/api/v1/activities/?skip=0")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 10


@pytest.mark.asyncio
async def test_list_activities_pagination_limit_one(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that limit value of 1 is accepted (edge case)."""
    # Create some test activities
    for i in range(10):
        activity = Activity(
            titulo=f"Actividad {i}",
            descripcion=f"Descripción de actividad {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        db_session.add(activity)
    await db_session.commit()

    # Use limit of 1 (minimum allowed)
    response = await client.get("/api/v1/activities/?limit=1")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1


# Tests combining search and pagination features


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_default(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search works with default pagination (skip=0, limit=20)."""
    # Create activities - some matching search, some not
    matching_activities = [
        Activity(
            titulo=f"Hotel Vista {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(15)
    ]
    non_matching_activities = [
        Activity(
            titulo=f"Restaurante {i}",
            descripcion=f"Restaurante {i}",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
        )
        for i in range(10)
    ]
    
    db_session.add_all(matching_activities + non_matching_activities)
    await db_session.commit()

    # Search for "hotel" with default pagination - should return all 15 matches
    response = await client.get("/api/v1/activities/?search=hotel")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 15
    
    # Verify all results match search
    for activity in activities:
        assert "hotel" in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_skip(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search works with skip parameter."""
    # Create 25 matching activities
    matching_activities = [
        Activity(
            titulo=f"Hotel Vista {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(25)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Skip first 20, should return remaining 5 matches
    response = await client.get("/api/v1/activities/?search=hotel&skip=20")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Verify all results match search
    for activity in activities:
        assert "hotel" in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search works with limit parameter."""
    # Create 15 matching activities
    matching_activities = [
        Activity(
            titulo=f"Tour Montaña {i}",
            descripcion=f"Tour {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        for i in range(15)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Request only 5 activities from search results
    response = await client.get("/api/v1/activities/?search=tour&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Verify all results match search
    for activity in activities:
        assert "tour" in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_skip_and_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search works with both skip and limit parameters."""
    # Create 30 matching activities
    matching_activities = [
        Activity(
            titulo=f"Hotel Premium {i:02d}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(30)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Skip 10, limit 5 - should return activities 10-14 from search results
    response = await client.get("/api/v1/activities/?search=hotel&skip=10&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Verify all results match search
    for activity in activities:
        assert "hotel" in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_beyond_available(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search pagination beyond available results returns empty list."""
    # Create 5 matching activities
    matching_activities = [
        Activity(
            titulo=f"Restaurante {i}",
            descripcion=f"Restaurante {i}",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
        )
        for i in range(5)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Skip beyond available search results
    response = await client.get("/api/v1/activities/?search=restaurante&skip=10")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 0


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_preserves_data_integrity(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search pagination returns correct data for each page without overlap."""
    # Create 10 matching activities with distinct titles
    matching_activities = [
        Activity(
            titulo=f"Hotel {i:02d}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(10)
    ]
    # Create some non-matching activities to ensure search is working
    non_matching = [
        Activity(
            titulo=f"Restaurante {i}",
            descripcion=f"Restaurante {i}",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
        )
        for i in range(5)
    ]
    
    db_session.add_all(matching_activities + non_matching)
    await db_session.commit()

    # Get first page of search results
    response1 = await client.get("/api/v1/activities/?search=hotel&skip=0&limit=5")
    assert response1.status_code == 200
    page1 = response1.json()
    assert len(page1) == 5
    
    # Verify all match search
    for activity in page1:
        assert "hotel" in activity["titulo"].lower()

    # Get second page of search results
    response2 = await client.get("/api/v1/activities/?search=hotel&skip=5&limit=5")
    assert response2.status_code == 200
    page2 = response2.json()
    assert len(page2) == 5
    
    # Verify all match search
    for activity in page2:
        assert "hotel" in activity["titulo"].lower()

    # Verify no overlap between pages
    page1_ids = {activity["id"] for activity in page1}
    page2_ids = {activity["id"] for activity in page2}
    assert len(page1_ids.intersection(page2_ids)) == 0


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_mixed_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that pagination correctly handles search results mixed with non-matching activities."""
    # Create mix of matching and non-matching activities
    matching_activities = [
        Activity(
            titulo=f"Tour {i}",
            descripcion=f"Tour {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        for i in range(8)
    ]
    non_matching_activities = [
        Activity(
            titulo=f"Restaurante {i}",
            descripcion=f"Restaurante {i}",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
        )
        for i in range(12)
    ]
    
    db_session.add_all(matching_activities + non_matching_activities)
    await db_session.commit()

    # Search with pagination - should only return matching activities
    response = await client.get("/api/v1/activities/?search=tour&skip=0&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Verify all results match search and none are restaurants
    for activity in activities:
        assert "tour" in activity["titulo"].lower()
        assert "restaurante" not in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_case_insensitive(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search with pagination is case-insensitive."""
    # Create activities with mixed case
    matching_activities = [
        Activity(
            titulo=f"Hotel Vista {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(10)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Search with lowercase should work with pagination
    response = await client.get("/api/v1/activities/?search=hotel&skip=0&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Search with uppercase should work with pagination
    response = await client.get("/api/v1/activities/?search=HOTEL&skip=5&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_partial_match(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that partial search matches work correctly with pagination."""
    # Create activities that match partial search
    matching_activities = [
        Activity(
            titulo=f"Degustación de Vinos {i}",
            descripcion=f"Vino {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        )
        for i in range(12)
    ]
    
    db_session.add_all(matching_activities)
    await db_session.commit()

    # Partial search should work with pagination
    response = await client.get("/api/v1/activities/?search=vino&skip=0&limit=5")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 5
    
    # Verify all results contain the search term
    for activity in activities:
        assert "vino" in activity["titulo"].lower()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_no_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search with no matches returns empty list even with pagination."""
    # Create activities that don't match search
    activities = [
        Activity(
            titulo=f"Restaurante {i}",
            descripcion=f"Restaurante {i}",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
        )
        for i in range(10)
    ]
    
    db_session.add_all(activities)
    await db_session.commit()

    # Search for something that doesn't exist - should return empty with pagination
    response = await client.get("/api/v1/activities/?search=hotel&skip=0&limit=5")
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 0
    assert activities_result == []


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_validation_negative_skip(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that negative skip values are rejected even when search is provided."""
    # Create some test activities
    activities = [
        Activity(
            titulo=f"Hotel {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(5)
    ]
    db_session.add_all(activities)
    await db_session.commit()

    # Attempt to use negative skip with search
    response = await client.get("/api/v1/activities/?search=hotel&skip=-1")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_validation_zero_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that zero limit values are rejected even when search is provided."""
    # Create some test activities
    activities = [
        Activity(
            titulo=f"Hotel {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(5)
    ]
    db_session.add_all(activities)
    await db_session.commit()

    # Attempt to use zero limit with search
    response = await client.get("/api/v1/activities/?search=hotel&limit=0")
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.asyncio
async def test_list_activities_search_with_pagination_validation_exceeds_max_limit(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that limit values exceeding 100 are rejected even when search is provided."""
    # Create some test activities
    activities = [
        Activity(
            titulo=f"Hotel {i}",
            descripcion=f"Hotel {i}",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        )
        for i in range(5)
    ]
    db_session.add_all(activities)
    await db_session.commit()

    # Attempt to use limit > 100 with search
    response = await client.get("/api/v1/activities/?search=hotel&limit=101")
    assert response.status_code == 422
    assert "detail" in response.json()
