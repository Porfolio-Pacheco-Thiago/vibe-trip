"""Tests for activity rating filtering functionality (US-9)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.core.roles import ROLES
from vibetrip_backend.core.security import create_access_token, hash_password
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.establishment import Establishment


@pytest.mark.asyncio
async def test_filter_activities_by_min_rating(
    client: AsyncClient, db_session: AsyncSession
):
    """Test filtering activities by minimum rating.
    
    Acceptance criteria:
    - El sistema debe permitir filtrar actividades por calificación mínima
    """
    # Create test activities with different ratings
    activities = [
        Activity(
            titulo="Excellent Tour",
            descripcion="Highly rated tour",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2000.00"),
            calificacion=Decimal("4.5"),
        ),
        Activity(
            titulo="Good Restaurant",
            descripcion="Good food",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1500.00"),
            calificacion=Decimal("3.8"),
        ),
        Activity(
            titulo="Average Hotel",
            descripcion="Decent accommodation",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
            calificacion=Decimal("2.5"),
        ),
        Activity(
            titulo="Basic Hostel",
            descripcion="Budget option",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
            calificacion=Decimal("2.0"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by min_calificacion >= 3.0
    response = await client.get("/api/v1/activities/", params={"min_calificacion": 3.0})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Excellent Tour" in titles
    assert "Good Restaurant" in titles
    assert "Average Hotel" not in titles
    assert "Basic Hostel" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_max_rating(
    client: AsyncClient, db_session: AsyncSession
):
    """Test filtering activities by maximum rating.
    
    Acceptance criteria:
    - El sistema debe permitir filtrar actividades por calificación máxima
    """
    # Create test activities with different ratings
    activities = [
        Activity(
            titulo="Premium Experience",
            descripcion="Top rated",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("3000.00"),
            calificacion=Decimal("5.0"),
        ),
        Activity(
            titulo="Great Tour",
            descripcion="Very good",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2500.00"),
            calificacion=Decimal("4.2"),
        ),
        Activity(
            titulo="Standard Tour",
            descripcion="Average",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.00"),
            calificacion=Decimal("3.0"),
        ),
        Activity(
            titulo="Budget Option",
            descripcion="Basic",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("800.00"),
            calificacion=Decimal("2.0"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by max_calificacion <= 3.5
    response = await client.get("/api/v1/activities/", params={"max_calificacion": 3.5})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Standard Tour" in titles
    assert "Budget Option" in titles
    assert "Premium Experience" not in titles
    assert "Great Tour" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_rating_range(
    client: AsyncClient, db_session: AsyncSession
):
    """Test filtering activities by rating range (min and max).
    
    Acceptance criteria:
    - El sistema debe permitir filtrar actividades por rango de calificación
    """
    # Create test activities with various ratings
    activities = [
        Activity(
            titulo="Excellent Service",
            descripcion="Outstanding",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2500.00"),
            calificacion=Decimal("4.8"),
        ),
        Activity(
            titulo="Very Good Option",
            descripcion="Highly recommended",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2000.00"),
            calificacion=Decimal("4.3"),
        ),
        Activity(
            titulo="Good Choice",
            descripcion="Solid option",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1800.00"),
            calificacion=Decimal("3.7"),
        ),
        Activity(
            titulo="Acceptable",
            descripcion="Decent",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1200.00"),
            calificacion=Decimal("3.0"),
        ),
        Activity(
            titulo="Below Average",
            descripcion="Could be better",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("900.00"),
            calificacion=Decimal("2.5"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by rating range 3.5 - 4.5
    response = await client.get(
        "/api/v1/activities/",
        params={"min_calificacion": 3.5, "max_calificacion": 4.5}
    )
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Very Good Option" in titles
    assert "Good Choice" in titles
    assert "Excellent Service" not in titles
    assert "Acceptable" not in titles
    assert "Below Average" not in titles


@pytest.mark.asyncio
async def test_filter_activities_with_null_ratings(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that activities with null ratings are not included in filtered results.
    
    Acceptance criteria:
    - Las actividades sin calificación no deben aparecer en los resultados filtrados
    """
    # Create activities with and without ratings
    activities = [
        Activity(
            titulo="Rated Activity 1",
            descripcion="Has rating",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2000.00"),
            calificacion=Decimal("4.0"),
        ),
        Activity(
            titulo="Rated Activity 2",
            descripcion="Has rating",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1500.00"),
            calificacion=Decimal("3.5"),
        ),
        Activity(
            titulo="Unrated Activity 1",
            descripcion="No rating",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("3000.00"),
            calificacion=None,
        ),
        Activity(
            titulo="Unrated Activity 2",
            descripcion="No rating",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
            calificacion=None,
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by min_calificacion - should exclude null ratings
    response = await client.get("/api/v1/activities/", params={"min_calificacion": 0.0})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Rated Activity 1" in titles
    assert "Rated Activity 2" in titles
    assert "Unrated Activity 1" not in titles
    assert "Unrated Activity 2" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_rating_boundary_values(
    client: AsyncClient, db_session: AsyncSession
):
    """Test filtering with boundary values (0 and 5).
    
    Acceptance criteria:
    - El filtro debe funcionar correctamente con valores límite (0 y 5)
    """
    # Create activities with boundary ratings
    activities = [
        Activity(
            titulo="Perfect Rating",
            descripcion="5 stars",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("3000.00"),
            calificacion=Decimal("5.0"),
        ),
        Activity(
            titulo="Near Perfect",
            descripcion="Almost 5 stars",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.00"),
            calificacion=Decimal("4.9"),
        ),
        Activity(
            titulo="Lowest Rating",
            descripcion="Needs improvement",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("500.00"),
            calificacion=Decimal("0.0"),
        ),
        Activity(
            titulo="Very Low",
            descripcion="Poor",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("600.00"),
            calificacion=Decimal("0.5"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter for perfect ratings
    response = await client.get("/api/v1/activities/", params={"min_calificacion": 5.0})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 1
    assert results[0]["titulo"] == "Perfect Rating"
    
    # Filter for ratings up to 1.0
    response = await client.get("/api/v1/activities/", params={"max_calificacion": 1.0})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Lowest Rating" in titles
    assert "Very Low" in titles


@pytest.mark.asyncio
async def test_filter_activities_rating_validation_min_negative(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that negative min_calificacion is rejected.
    
    Acceptance criteria:
    - No se deben permitir valores negativos de calificación
    """
    response = await client.get("/api/v1/activities/", params={"min_calificacion": -1.0})
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_filter_activities_rating_validation_max_exceeds(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that max_calificacion above 5 is rejected.
    
    Acceptance criteria:
    - No se deben permitir valores mayores a 5 en calificación
    """
    response = await client.get("/api/v1/activities/", params={"max_calificacion": 6.0})
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_filter_activities_rating_validation_min_exceeds(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that min_calificacion above 5 is rejected."""
    response = await client.get("/api/v1/activities/", params={"min_calificacion": 5.5})
    assert response.status_code == 422  # Validation error


@pytest.mark.asyncio
async def test_filter_activities_rating_combined_with_other_filters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test combining rating filters with other filters (search, type, price).
    
    Acceptance criteria:
    - El filtro por calificación debe poder combinarse con otros filtros
    """
    # Create diverse activities
    activities = [
        Activity(
            titulo="Wine Tasting Experience",
            descripcion="Premium wine tasting",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2500.00"),
            calificacion=Decimal("4.7"),
        ),
        Activity(
            titulo="Wine Restaurant",
            descripcion="Wine and dine",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("3500.00"),
            calificacion=Decimal("4.2"),
        ),
        Activity(
            titulo="Budget Wine Tour",
            descripcion="Affordable wine tour",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("800.00"),
            calificacion=Decimal("3.5"),
        ),
        Activity(
            titulo="Luxury Wine Hotel",
            descripcion="Premium accommodation",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("8000.00"),
            calificacion=Decimal("4.8"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Combine search + rating + type
    response = await client.get(
        "/api/v1/activities/",
        params={
            "search": "wine",
            "tipo": "experiencia",
            "min_calificacion": 4.0
        }
    )
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 1
    assert results[0]["titulo"] == "Wine Tasting Experience"
    
    # Combine price + rating
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_precio": 3000.00,
            "min_calificacion": 4.0
        }
    )
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 2
    titles = [a["titulo"] for a in results]
    assert "Wine Restaurant" in titles
    assert "Luxury Wine Hotel" in titles


@pytest.mark.asyncio
async def test_list_activities_includes_rating_in_response(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that calificacion is included in the activity response.
    
    Acceptance criteria:
    - La calificación debe mostrarse en la información de cada actividad
    """
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1500.00"),
        calificacion=Decimal("4.3"),
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    response = await client.get("/api/v1/activities/")
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 1
    assert "calificacion" in results[0]
    assert Decimal(str(results[0]["calificacion"])) == Decimal("4.3")


@pytest.mark.asyncio
async def test_list_activities_shows_null_rating(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that activities without rating show null in response.
    
    Acceptance criteria:
    - Las actividades sin calificación deben mostrar null
    """
    activity = Activity(
        titulo="Unrated Activity",
        descripcion="No rating yet",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        calificacion=None,
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    response = await client.get("/api/v1/activities/")
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 1
    assert "calificacion" in results[0]
    assert results[0]["calificacion"] is None


@pytest.mark.asyncio
async def test_filter_activities_rating_no_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering with no matching ratings returns empty list.
    
    Acceptance criteria:
    - Si no hay actividades que coincidan, debe retornar lista vacía
    """
    # Create activities with low ratings
    activities = [
        Activity(
            titulo="Low Rated 1",
            descripcion="Needs improvement",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
            calificacion=Decimal("2.0"),
        ),
        Activity(
            titulo="Low Rated 2",
            descripcion="Below average",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1200.00"),
            calificacion=Decimal("2.5"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter for high ratings that don't exist
    response = await client.get("/api/v1/activities/", params={"min_calificacion": 4.5})
    assert response.status_code == 200
    results = response.json()
    assert len(results) == 0
    assert results == []


@pytest.mark.asyncio
async def test_update_activity_rating(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that establishments can update activity ratings.
    
    Acceptance criteria:
    - El dueño debe poder actualizar la calificación de una actividad
    """
    # Create an establishment
    establishment = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create an activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        calificacion=Decimal("3.5"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Update the rating
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"calificacion": 4.5},
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 200
    data = response.json()
    assert Decimal(str(data["calificacion"])) == Decimal("4.5")
    
    # Verify the change persisted
    await db_session.refresh(activity)
    assert activity.calificacion == Decimal("4.5")


@pytest.mark.asyncio
async def test_update_activity_rating_validation_negative(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating with negative rating is rejected.
    
    Acceptance criteria:
    - No se deben permitir calificaciones negativas
    """
    establishment = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        calificacion=Decimal("3.0"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to update with negative rating
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"calificacion": -1.5},
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 422
    
    # Verify rating wasn't changed
    await db_session.refresh(activity)
    assert activity.calificacion == Decimal("3.0")


@pytest.mark.asyncio
async def test_update_activity_rating_validation_exceeds_max(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating with rating above 5 is rejected.
    
    Acceptance criteria:
    - No se deben permitir calificaciones mayores a 5
    """
    establishment = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        calificacion=Decimal("4.0"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Try to update with rating above 5
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"calificacion": 5.5},
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 422
    
    # Verify rating wasn't changed
    await db_session.refresh(activity)
    assert activity.calificacion == Decimal("4.0")


@pytest.mark.asyncio
async def test_update_activity_rating_to_null(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that rating can be set to null (remove rating).
    
    Acceptance criteria:
    - La calificación puede ser removida estableciéndola a null
    """
    establishment = Establishment(
        email="owner@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        calificacion=Decimal("4.0"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)
    
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)
    
    # Set rating to null
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"calificacion": None},
        headers={"Authorization": f"Bearer {token}"},
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["calificacion"] is None
    
    # Verify the change persisted
    await db_session.refresh(activity)
    assert activity.calificacion is None
