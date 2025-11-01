"""Tests for activity search by name functionality (US-5)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.models.activity import Activity


@pytest.mark.asyncio
async def test_search_activities_partial_match(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that searching activities returns partial matches.

    Acceptance criteria:
    - El sistema debe aceptar búsquedas parciales, no sólo coincidencias exactas
    - Al confirmar la búsqueda, deben mostrarse actividades que contengan el texto
      ingresado en su nombre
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
        titulo="Tour por Viñedos",
        descripcion="Recorrido guiado por viñedos históricos",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("3000.00"),
        telefono="+54 261 999-8888",
        email="tours@vinedos.com",
    )

    activity3 = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )

    db_session.add_all([activity1, activity2, activity3])
    await db_session.commit()

    # Search for "vino" should match "Degustación de Vinos"
    response = await client.get("/api/v1/activities/", params={"search": "vino"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Degustación de Vinos"

    # Search for "viñ" should match "Tour por Viñedos"
    response = await client.get("/api/v1/activities/", params={"search": "viñ"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Tour por Viñedos"


@pytest.mark.asyncio
async def test_search_activities_case_insensitive(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search is case-insensitive.

    Acceptance criteria:
    - El sistema debe aceptar búsquedas parciales, no sólo coincidencias exactas
    """
    activity = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )

    db_session.add(activity)
    await db_session.commit()

    # Search with lowercase
    response = await client.get("/api/v1/activities/", params={"search": "vinos"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Degustación de Vinos"

    # Search with uppercase
    response = await client.get("/api/v1/activities/", params={"search": "VINOS"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Degustación de Vinos"

    # Search with mixed case
    response = await client.get("/api/v1/activities/", params={"search": "ViNoS"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Degustación de Vinos"


@pytest.mark.asyncio
async def test_search_activities_no_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that searching with no matches returns empty list.

    Acceptance criteria:
    - Si no hay actividades coincidentes, debe mostrarse un mensaje claro
      indicando que no se encontraron resultados
    """
    # Create test activities
    activity = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )

    db_session.add(activity)
    await db_session.commit()

    # Search for something that doesn't exist
    response = await client.get(
        "/api/v1/activities/", params={"search": "montañismo"}
    )
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 0
    assert activities == []


@pytest.mark.asyncio
async def test_search_activities_multiple_matches(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search returns all matching activities.

    Acceptance criteria:
    - Al confirmar la búsqueda, deben mostrarse actividades que contengan el texto
      ingresado en su nombre
    """
    # Create test activities
    activities = [
        Activity(
            titulo="Hotel Vista Hermosa",
            descripcion="Hotel boutique con spa",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("15000.00"),
            telefono="+54 2901 456-7890",
            email="reservas@vistahermosa.com",
        ),
        Activity(
            titulo="Hotel Plaza Central",
            descripcion="Hotel céntrico con todas las comodidades",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("12000.00"),
            telefono="+54 11 5555-6666",
            email="info@plazacentral.com",
        ),
        Activity(
            titulo="Hostel Los Amigos",
            descripcion="Hostel económico para mochileros",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
            telefono="+54 11 4444-3333",
            email="contacto@losamigos.com",
        ),
    ]

    db_session.add_all(activities)
    await db_session.commit()

    # Search for "hotel" should match both hotels
    response = await client.get("/api/v1/activities/", params={"search": "hotel"})
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 2
    titles = [a["titulo"] for a in activities_result]
    assert "Hotel Vista Hermosa" in titles
    assert "Hotel Plaza Central" in titles
    assert "Hostel Los Amigos" not in titles


@pytest.mark.asyncio
async def test_search_activities_without_search_parameter(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that not providing search parameter returns all activities.

    Acceptance criteria:
    - Los resultados deben actualizarse de acuerdo al texto ingresado por el usuario
    """
    # Create test activities
    activities = [
        Activity(
            titulo="Actividad 1",
            descripcion="Descripción 1",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        ),
        Activity(
            titulo="Actividad 2",
            descripcion="Descripción 2",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2000.00"),
        ),
        Activity(
            titulo="Actividad 3",
            descripcion="Descripción 3",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("3000.00"),
        ),
    ]

    db_session.add_all(activities)
    await db_session.commit()

    # Request without search parameter should return all activities
    response = await client.get("/api/v1/activities/")
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 3


@pytest.mark.asyncio
async def test_search_activities_empty_search_string(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that empty search string returns all activities.

    Acceptance criteria:
    - Los resultados deben actualizarse de acuerdo al texto ingresado por el usuario
    """
    # Create test activities
    activities = [
        Activity(
            titulo="Actividad 1",
            descripcion="Descripción 1",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        ),
        Activity(
            titulo="Actividad 2",
            descripcion="Descripción 2",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2000.00"),
        ),
    ]

    db_session.add_all(activities)
    await db_session.commit()

    # Empty search string should return all activities
    response = await client.get("/api/v1/activities/", params={"search": ""})
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 2


@pytest.mark.asyncio
async def test_search_activities_with_special_characters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search works with special characters (accents, etc.).

    Acceptance criteria:
    - El sistema debe aceptar búsquedas parciales, no sólo coincidencias exactas
    """
    activity = Activity(
        titulo="Excursión a la Montaña",
        descripcion="Trekking guiado",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("4000.00"),
        telefono="+54 2944 111-2222",
        email="info@montana.com",
    )

    db_session.add(activity)
    await db_session.commit()

    # Search with accent should work
    response = await client.get("/api/v1/activities/", params={"search": "montaña"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Excursión a la Montaña"

    # Search for "excursión" with accent
    response = await client.get("/api/v1/activities/", params={"search": "excursión"})
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Excursión a la Montaña"


@pytest.mark.asyncio
async def test_search_activities_returns_complete_information(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that search results include all required activity fields.

    Acceptance criteria:
    - Al confirmar la búsqueda, deben mostrarse actividades que contengan el texto
      ingresado en su nombre
    """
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

    response = await client.get("/api/v1/activities/", params={"search": "cabalgata"})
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
    assert (
        activity_data["descripcion"]
        == "Recorrido a caballo por las montañas con guía experto"
    )
    assert activity_data["tipo"] == ActivityType.EXPERIENCIA.value
    assert Decimal(str(activity_data["precio"])) == Decimal("5000.00")
    assert activity_data["telefono"] == "+54 2962 111-2222"
    assert activity_data["email"] == "info@cabalgatasmontana.com"


@pytest.mark.asyncio
async def test_search_activities_escapes_sql_wildcards(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that SQL wildcard characters are properly escaped.

    This ensures that special characters like % and _ are treated as
    literal characters in the search, not as SQL wildcards.
    """
    # Create test activities with special characters
    activities = [
        Activity(
            titulo="100% Natural Tour",
            descripcion="Tour completamente natural",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2000.00"),
        ),
        Activity(
            titulo="Tour_Premium",
            descripcion="Tour premium exclusivo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("5000.00"),
        ),
        Activity(
            titulo="Natural Adventure",
            descripcion="Aventura en la naturaleza",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("3000.00"),
        ),
    ]

    db_session.add_all(activities)
    await db_session.commit()

    # Search for "100%" should only match "100% Natural Tour"
    # The % should be treated as a literal character, not a wildcard
    response = await client.get("/api/v1/activities/", params={"search": "100%"})
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 1
    assert activities_result[0]["titulo"] == "100% Natural Tour"

    # Search for "Tour_" should only match "Tour_Premium"
    # The _ should be treated as a literal character, not a single-character wildcard
    response = await client.get("/api/v1/activities/", params={"search": "Tour_"})
    assert response.status_code == 200
    activities_result = response.json()
    assert len(activities_result) == 1
    assert activities_result[0]["titulo"] == "Tour_Premium"

