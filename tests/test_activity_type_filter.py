"""Tests for activity type filtering functionality."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.models.activity import Activity


@pytest.mark.asyncio
async def test_filter_by_alojamiento_type(client: AsyncClient, db_session: AsyncSession):
    """Test filtering activities by 'alojamiento' type using ActivityType."""
    # Create activities of different types
    alojamiento = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique con spa y piscina climatizada",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
    )
    
    experiencia = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )
    
    culinario = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina con vista al lago",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )
    
    db_session.add(alojamiento)
    db_session.add(experiencia)
    db_session.add(culinario)
    await db_session.commit()
    
    # Filter by alojamiento type
    response = await client.get(f"/api/v1/activities/?tipo={ActivityType.ALOJAMIENTO.value}")
    
    assert response.status_code == 200
    activities = response.json()
    
    # Should only return alojamiento activities
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Hotel Vista Hermosa"
    assert activities[0]["tipo"] == ActivityType.ALOJAMIENTO.value


@pytest.mark.asyncio
async def test_filter_by_experiencia_type(client: AsyncClient, db_session: AsyncSession):
    """Test filtering activities by 'experiencia' type using ActivityType."""
    # Create activities of different types
    experiencia1 = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )
    
    experiencia2 = Activity(
        titulo="Cabalgata por la Montaña",
        descripcion="Recorrido a caballo por las montañas con guía experto",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("5000.00"),
        telefono="+54 2962 111-2222",
        email="info@cabalgatasmontana.com",
    )
    
    alojamiento = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique con spa",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
    )
    
    db_session.add(experiencia1)
    db_session.add(experiencia2)
    db_session.add(alojamiento)
    await db_session.commit()
    
    # Filter by experiencia type
    response = await client.get(f"/api/v1/activities/?tipo={ActivityType.EXPERIENCIA.value}")
    
    assert response.status_code == 200
    activities = response.json()
    
    # Should return both experiencia activities
    assert len(activities) == 2
    assert all(a["tipo"] == ActivityType.EXPERIENCIA.value for a in activities)
    titulos = {a["titulo"] for a in activities}
    assert "Degustación de Vinos" in titulos
    assert "Cabalgata por la Montaña" in titulos


@pytest.mark.asyncio
async def test_filter_by_culinario_type(client: AsyncClient, db_session: AsyncSession):
    """Test filtering activities by 'culinario' type using ActivityType."""
    # Create activities of different types
    culinario1 = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional argentina con vista al lago",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )
    
    culinario2 = Activity(
        titulo="Parrilla Don Pepe",
        descripcion="La mejor parrilla de la región",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("4000.00"),
        telefono="+54 294 123-4567",
        email="info@parrilladonpepe.com",
    )
    
    experiencia = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación de vinos",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )
    
    db_session.add(culinario1)
    db_session.add(culinario2)
    db_session.add(experiencia)
    await db_session.commit()
    
    # Filter by culinario type
    response = await client.get(f"/api/v1/activities/?tipo={ActivityType.CULINARIO.value}")
    
    assert response.status_code == 200
    activities = response.json()
    
    # Should return both culinario activities
    assert len(activities) == 2
    assert all(a["tipo"] == ActivityType.CULINARIO.value for a in activities)
    titulos = {a["titulo"] for a in activities}
    assert "Restaurante El Buen Sabor" in titulos
    assert "Parrilla Don Pepe" in titulos


@pytest.mark.asyncio
async def test_filter_by_invalid_type(client: AsyncClient, db_session: AsyncSession):
    """Test that filtering by an invalid type returns 400 error."""
    # Create a test activity
    activity = Activity(
        titulo="Test Activity",
        descripcion="Test description",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("1000.00"),
        telefono="+54 123 456-7890",
        email="test@example.com",
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Try to filter by an invalid type
    response = await client.get("/api/v1/activities/?tipo=invalid_type")
    
    assert response.status_code == 400
    assert "Tipo inválido" in response.json()["detail"]
    
    # Verify the error message includes the valid types
    error_detail = response.json()["detail"]
    assert ActivityType.ALOJAMIENTO.value in error_detail
    assert ActivityType.EXPERIENCIA.value in error_detail
    assert ActivityType.CULINARIO.value in error_detail


@pytest.mark.asyncio
async def test_filter_with_empty_result(client: AsyncClient, db_session: AsyncSession):
    """Test filtering by a valid type when no activities of that type exist."""
    # Create only alojamiento activities
    alojamiento = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
    )
    
    db_session.add(alojamiento)
    await db_session.commit()
    
    # Filter by experiencia type (which doesn't exist)
    response = await client.get(f"/api/v1/activities/?tipo={ActivityType.EXPERIENCIA.value}")
    
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 0


@pytest.mark.asyncio
async def test_filter_type_combined_with_search(client: AsyncClient, db_session: AsyncSession):
    """Test that type filtering can be combined with search functionality."""
    # Create activities
    experiencia1 = Activity(
        titulo="Degustación de Vinos Premium",
        descripcion="Experiencia de degustación de vinos en bodega local",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )
    
    experiencia2 = Activity(
        titulo="Cabalgata por la Montaña",
        descripcion="Recorrido a caballo",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("5000.00"),
        telefono="+54 2962 111-2222",
        email="info@cabalgatasmontana.com",
    )
    
    culinario = Activity(
        titulo="Degustación Gastronómica",
        descripcion="Menú degustación en restaurante gourmet",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("8000.00"),
        telefono="+54 294 987-6543",
        email="contacto@gourmet.com",
    )
    
    db_session.add(experiencia1)
    db_session.add(experiencia2)
    db_session.add(culinario)
    await db_session.commit()
    
    # Filter by experiencia type AND search for "Degustación"
    response = await client.get(
        f"/api/v1/activities/?tipo={ActivityType.EXPERIENCIA.value}&search=Degustación"
    )
    
    assert response.status_code == 200
    activities = response.json()
    
    # Should only return the experiencia with "Degustación" in the title
    assert len(activities) == 1
    assert activities[0]["titulo"] == "Degustación de Vinos Premium"
    assert activities[0]["tipo"] == ActivityType.EXPERIENCIA.value


@pytest.mark.asyncio
async def test_no_filter_returns_all_activities(client: AsyncClient, db_session: AsyncSession):
    """Test that when no type filter is applied, all activities are returned."""
    # Create activities of all types
    alojamiento = Activity(
        titulo="Hotel Vista Hermosa",
        descripcion="Hotel boutique",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("15000.00"),
        telefono="+54 2901 456-7890",
        email="reservas@vistahermosa.com",
    )
    
    experiencia = Activity(
        titulo="Degustación de Vinos",
        descripcion="Experiencia de degustación",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2500.00"),
        telefono="+54 261 123-4567",
        email="info@bodegaejemplo.com",
    )
    
    culinario = Activity(
        titulo="Restaurante El Buen Sabor",
        descripcion="Cocina tradicional",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3500.50"),
        telefono="+54 294 987-6543",
        email="contacto@elbuensabor.com",
    )
    
    db_session.add(alojamiento)
    db_session.add(experiencia)
    db_session.add(culinario)
    await db_session.commit()
    
    # Request without type filter
    response = await client.get("/api/v1/activities/")
    
    assert response.status_code == 200
    activities = response.json()
    
    # Should return all 3 activities
    assert len(activities) == 3
    tipos = {a["tipo"] for a in activities}
    assert ActivityType.ALOJAMIENTO.value in tipos
    assert ActivityType.EXPERIENCIA.value in tipos
    assert ActivityType.CULINARIO.value in tipos


@pytest.mark.asyncio
async def test_filter_type_case_sensitive(client: AsyncClient, db_session: AsyncSession):
    """Test that type filtering is case-sensitive (lowercase required)."""
    # Create a test activity
    activity = Activity(
        titulo="Hotel Test",
        descripcion="Test hotel",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("10000.00"),
        telefono="+54 123 456-7890",
        email="test@hotel.com",
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Try with uppercase (should fail)
    response = await client.get("/api/v1/activities/?tipo=ALOJAMIENTO")
    assert response.status_code == 400
    
    # Try with mixed case (should fail)
    response = await client.get("/api/v1/activities/?tipo=Alojamiento")
    assert response.status_code == 400
    
    # Try with correct lowercase (should succeed)
    response = await client.get(f"/api/v1/activities/?tipo={ActivityType.ALOJAMIENTO.value}")
    assert response.status_code == 200
    activities = response.json()
    assert len(activities) == 1
