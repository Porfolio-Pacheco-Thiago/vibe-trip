"""Tests for establishment activities listing endpoint (US-47)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.core.security import hash_password
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.establishment import Establishment


@pytest.mark.asyncio
async def test_list_establishment_activities_empty(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that listing activities for an establishment with no activities returns empty list.
    
    Acceptance criteria:
    - Si no hay actividades disponibles, debe mostrarse un mensaje claro
      indicando que no existen opciones (empty list).
    """
    # Create an establishment
    establishment = Establishment(
        email="establishment@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Request activities for the establishment
    response = await client.get(f"/api/v1/establishments/{establishment.id}/activities")

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_list_establishment_activities_with_data(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that listing activities for an establishment returns correct information.
    
    Acceptance criteria:
    - Mostrar la lista completa si se accede a ella
    - Cada actividad debe mostrar información básica: nombre (titulo), tipo,
      ubicación y precio
    """
    # Create an establishment
    establishment = Establishment(
        email="establishment@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create test activities for the establishment
    activity1 = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        ubicacion="Mendoza, Argentina",
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
        establishment_id=establishment.id,
    )

    activity2 = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina con vista al lago",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        ubicacion="Bariloche, Argentina",
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
        establishment_id=establishment.id,
    )

    activity3 = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique con spa y piscina climatizada",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        ubicacion="Ushuaia, Argentina",
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
        establishment_id=establishment.id,
    )

    db_session.add_all([activity1, activity2, activity3])
    await db_session.commit()

    # Request activities for the establishment
    response = await client.get(f"/api/v1/establishments/{establishment.id}/activities")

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
    assert activities[0]["ubicacion"] == "Mendoza, Argentina"
    assert activities[0]["telefono"] == "+54 261 123-4567"
    assert activities[0]["email"] == "info@bodegaejemplo.com"
    assert activities[0]["establishment_id"] == establishment.id

    # Verify the second activity
    assert activities[1]["titulo"] == "Restaurante El Buen Sabor"
    assert activities[1]["tipo"] == ActivityType.CULINARIO.value
    assert Decimal(str(activities[1]["precio"])) == Decimal("3500.50")
    assert activities[1]["ubicacion"] == "Bariloche, Argentina"

    # Verify the third activity
    assert activities[2]["titulo"] == "Hotel Vista Hermosa"
    assert activities[2]["tipo"] == ActivityType.ALOJAMIENTO.value
    assert Decimal(str(activities[2]["precio"])) == Decimal("15000.00")
    assert activities[2]["ubicacion"] == "Ushuaia, Argentina"


@pytest.mark.asyncio
async def test_list_establishment_activities_filters_by_establishment(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that activities are properly filtered by establishment.
    
    Ensures that only activities belonging to the specific establishment are returned,
    and activities from other establishments are not included.
    """
    # Create two establishments
    establishment1 = Establishment(
        email="establishment1@example.com",
        hashed_password=hash_password("password123"),
        name="Establishment 1",
    )
    establishment2 = Establishment(
        email="establishment2@example.com",
        hashed_password=hash_password("password123"),
        name="Establishment 2",
    )
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)

    # Create activities for establishment 1
    activity1 = Activity(
        titulo="Activity from Establishment 1",
        descripcion="This belongs to establishment 1",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        ubicacion="Location 1",
        establishment_id=establishment1.id,
    )

    # Create activities for establishment 2
    activity2 = Activity(
        titulo="Activity from Establishment 2",
        descripcion="This belongs to establishment 2",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("2000.00"),
        ubicacion="Location 2",
        establishment_id=establishment2.id,
    )

    db_session.add_all([activity1, activity2])
    await db_session.commit()

    # Request activities for establishment 1
    response = await client.get(f"/api/v1/establishments/{establishment1.id}/activities")

    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Activity from Establishment 1"
    assert activities[0]["establishment_id"] == establishment1.id

    # Request activities for establishment 2
    response = await client.get(f"/api/v1/establishments/{establishment2.id}/activities")

    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Activity from Establishment 2"
    assert activities[0]["establishment_id"] == establishment2.id


@pytest.mark.asyncio
async def test_list_establishment_activities_nonexistent_establishment(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that requesting activities for a non-existent establishment returns 404.
    
    Acceptance criteria:
    - Si falla la obtención de actividades, debe mostrarse un mensaje claro
      indicando que ha fallado.
    """
    # Request activities for a non-existent establishment
    response = await client.get("/api/v1/establishments/99999/activities")

    assert response.status_code == 404
    assert "Establecimiento no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_list_establishment_activities_no_authentication_required(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that the endpoint is publicly accessible without authentication.
    
    According to requirements, all users (even not logged in) should be able
    to consult the endpoint.
    """
    # Create an establishment
    establishment = Establishment(
        email="establishment@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create an activity
    activity = Activity(
        titulo="Public Activity",
        descripcion="This activity should be accessible without auth",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("5000.00"),
        ubicacion="Public Location",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()

    # Request activities WITHOUT providing authentication token
    response = await client.get(f"/api/v1/establishments/{establishment.id}/activities")

    # Should succeed without authentication
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Public Activity"


@pytest.mark.asyncio
async def test_list_establishment_activities_returns_all_fields(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all required fields are returned for each activity.
    
    Acceptance criteria:
    - Cada actividad debe mostrar información básica: nombre (titulo), tipo,
      ubicación y precio
    """
    # Create an establishment
    establishment = Establishment(
        email="establishment@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create a test activity with all fields
    activity = Activity(
        titulo="Complete Activity",
        descripcion="Activity with all fields",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("5000.00"),
        ubicacion="Complete Location",
        telefono="+54 2962 111-2222",
        email="info@complete.com",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()

    response = await client.get(f"/api/v1/establishments/{establishment.id}/activities")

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
    assert "ubicacion" in activity_data
    assert "telefono" in activity_data
    assert "email" in activity_data
    assert "establishment_id" in activity_data

    # Verify values match
    assert activity_data["titulo"] == "Complete Activity"
    assert activity_data["tipo"] == ActivityType.EXPERIENCIA.value
    assert Decimal(str(activity_data["precio"])) == Decimal("5000.00")
    assert activity_data["ubicacion"] == "Complete Location"
    assert activity_data["establishment_id"] == establishment.id
