"""Tests for activity price range filtering functionality (US-10)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.models.activity import Activity


@pytest.mark.asyncio
async def test_filter_activities_by_min_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering by minimum price returns only activities >= min_precio.
    
    Acceptance criteria:
    - El sistema debe permitir al usuario ingresar un rango de precios (mínimo y máximo)
    - Los resultados de la búsqueda deben actualizarse automáticamente mostrando 
      solo las actividades cuyo precio esté dentro del rango especificado
    """
    # Create test activities with different prices
    activities = [
        Activity(
            titulo="Actividad Económica",
            descripcion="Actividad de bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
            telefono="+54 11 1111-1111",
            email="economica@example.com",
        ),
        Activity(
            titulo="Actividad Media",
            descripcion="Actividad de precio medio",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.00"),
            telefono="+54 11 2222-2222",
            email="media@example.com",
        ),
        Activity(
            titulo="Actividad Costosa",
            descripcion="Actividad de alto costo",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
            telefono="+54 11 3333-3333",
            email="costosa@example.com",
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by min_precio = 2500
    response = await client.get("/api/v1/activities/", params={"min_precio": 2500})
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2
    
    # Verify only activities with precio >= 2500 are returned
    prices = [Decimal(str(a["precio"])) for a in result]
    assert all(price >= Decimal("2500.00") for price in prices)
    
    titles = [a["titulo"] for a in result]
    assert "Actividad Media" in titles
    assert "Actividad Costosa" in titles
    assert "Actividad Económica" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_max_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering by maximum price returns only activities <= max_precio.
    
    Acceptance criteria:
    - El sistema debe permitir al usuario ingresar un rango de precios (mínimo y máximo)
    - Los resultados de la búsqueda deben actualizarse automáticamente mostrando 
      solo las actividades cuyo precio esté dentro del rango especificado
    """
    # Create test activities with different prices
    activities = [
        Activity(
            titulo="Actividad Económica",
            descripcion="Actividad de bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
            telefono="+54 11 1111-1111",
            email="economica@example.com",
        ),
        Activity(
            titulo="Actividad Media",
            descripcion="Actividad de precio medio",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.00"),
            telefono="+54 11 2222-2222",
            email="media@example.com",
        ),
        Activity(
            titulo="Actividad Costosa",
            descripcion="Actividad de alto costo",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
            telefono="+54 11 3333-3333",
            email="costosa@example.com",
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by max_precio = 2500
    response = await client.get("/api/v1/activities/", params={"max_precio": 2500})
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2
    
    # Verify only activities with precio <= 2500 are returned
    prices = [Decimal(str(a["precio"])) for a in result]
    assert all(price <= Decimal("2500.00") for price in prices)
    
    titles = [a["titulo"] for a in result]
    assert "Actividad Económica" in titles
    assert "Actividad Media" in titles
    assert "Actividad Costosa" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_price_range(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering by both min and max price returns activities in range.
    
    Acceptance criteria:
    - El sistema debe permitir al usuario ingresar un rango de precios (mínimo y máximo)
    - Los resultados de la búsqueda deben actualizarse automáticamente mostrando 
      solo las actividades cuyo precio esté dentro del rango especificado
    """
    # Create test activities with different prices
    activities = [
        Activity(
            titulo="Actividad Muy Económica",
            descripcion="Actividad de muy bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("500.00"),
            telefono="+54 11 0000-0000",
            email="muyeconomica@example.com",
        ),
        Activity(
            titulo="Actividad Económica",
            descripcion="Actividad de bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.00"),
            telefono="+54 11 1111-1111",
            email="economica@example.com",
        ),
        Activity(
            titulo="Actividad Media",
            descripcion="Actividad de precio medio",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.00"),
            telefono="+54 11 2222-2222",
            email="media@example.com",
        ),
        Activity(
            titulo="Actividad Cara",
            descripcion="Actividad de precio alto",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("4000.00"),
            telefono="+54 11 3333-3333",
            email="cara@example.com",
        ),
        Activity(
            titulo="Actividad Muy Cara",
            descripcion="Actividad de muy alto costo",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("10000.00"),
            telefono="+54 11 4444-4444",
            email="muycara@example.com",
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by price range: 1500 <= precio <= 4000
    response = await client.get(
        "/api/v1/activities/", 
        params={"min_precio": 1500, "max_precio": 4000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 3
    
    # Verify only activities within the price range are returned
    prices = [Decimal(str(a["precio"])) for a in result]
    assert all(Decimal("1500.00") <= price <= Decimal("4000.00") for price in prices)
    
    titles = [a["titulo"] for a in result]
    assert "Actividad Económica" in titles
    assert "Actividad Media" in titles
    assert "Actividad Cara" in titles
    assert "Actividad Muy Económica" not in titles
    assert "Actividad Muy Cara" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_price_with_exact_match(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter includes exact matches at boundaries.
    
    Acceptance criteria:
    - Los resultados de la búsqueda deben actualizarse automáticamente mostrando 
      solo las actividades cuyo precio esté dentro del rango especificado
    """
    # Create test activities
    activities = [
        Activity(
            titulo="Actividad 1000",
            descripcion="Precio exacto 1000",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        ),
        Activity(
            titulo="Actividad 2000",
            descripcion="Precio exacto 2000",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2000.00"),
        ),
        Activity(
            titulo="Actividad 3000",
            descripcion="Precio exacto 3000",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("3000.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter with exact boundaries: 1000 <= precio <= 3000
    response = await client.get(
        "/api/v1/activities/", 
        params={"min_precio": 1000, "max_precio": 3000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 3
    
    # All three activities should be included (boundaries are inclusive)
    titles = [a["titulo"] for a in result]
    assert "Actividad 1000" in titles
    assert "Actividad 2000" in titles
    assert "Actividad 3000" in titles


@pytest.mark.asyncio
async def test_filter_activities_by_price_no_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter returns empty list when no activities match.
    
    Acceptance criteria:
    - Si no hay actividades disponibles en el rango de precios, debe mostrarse un 
      mensaje claro indicando que no existen opciones
    """
    # Create test activities with prices between 1000-3000
    activities = [
        Activity(
            titulo="Actividad Económica",
            descripcion="Actividad de bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.00"),
        ),
        Activity(
            titulo="Actividad Media",
            descripcion="Actividad de precio medio",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by price range outside available activities: 5000 <= precio <= 10000
    response = await client.get(
        "/api/v1/activities/", 
        params={"min_precio": 5000, "max_precio": 10000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 0
    assert result == []


@pytest.mark.asyncio
async def test_filter_activities_by_price_with_zero_min(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter works with zero as minimum price (free activities).
    
    Acceptance criteria:
    - El sistema debe permitir al usuario ingresar un rango de precios (mínimo y máximo)
    """
    # Create test activities including a free one
    activities = [
        Activity(
            titulo="Actividad Gratuita",
            descripcion="Actividad sin costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("0.00"),
            telefono="+54 11 1111-1111",
            email="gratuita@example.com",
        ),
        Activity(
            titulo="Actividad Económica",
            descripcion="Actividad de bajo costo",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1000.00"),
            telefono="+54 11 2222-2222",
            email="economica@example.com",
        ),
        Activity(
            titulo="Actividad Cara",
            descripcion="Actividad de alto costo",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
            telefono="+54 11 3333-3333",
            email="cara@example.com",
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by price range: 0 <= precio <= 1000
    response = await client.get(
        "/api/v1/activities/", 
        params={"min_precio": 0, "max_precio": 1000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2
    
    titles = [a["titulo"] for a in result]
    assert "Actividad Gratuita" in titles
    assert "Actividad Económica" in titles
    assert "Actividad Cara" not in titles


@pytest.mark.asyncio
async def test_filter_activities_by_price_with_tipo(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter can be combined with tipo filter.
    
    Acceptance criteria:
    - El sistema debe permitir combinar filtros de precio y tipo
    - Los resultados deben cumplir ambos criterios
    """
    # Create test activities of different types and prices
    activities = [
        Activity(
            titulo="Experiencia Económica",
            descripcion="Experiencia de bajo costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.00"),
        ),
        Activity(
            titulo="Experiencia Cara",
            descripcion="Experiencia de alto costo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("5000.00"),
        ),
        Activity(
            titulo="Culinario Económico",
            descripcion="Culinario de bajo costo",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("1500.00"),
        ),
        Activity(
            titulo="Alojamiento Caro",
            descripcion="Alojamiento de alto costo",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("8000.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by tipo=experiencia AND min_precio=2000
    response = await client.get(
        "/api/v1/activities/", 
        params={"tipo": "experiencia", "min_precio": 2000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    
    # Should only return expensive experiencia
    assert result[0]["titulo"] == "Experiencia Cara"
    assert result[0]["tipo"] == ActivityType.EXPERIENCIA.value
    assert Decimal(str(result[0]["precio"])) == Decimal("5000.00")


@pytest.mark.asyncio
async def test_filter_activities_by_price_with_search(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter can be combined with search filter.
    
    Acceptance criteria:
    - El sistema debe permitir combinar filtros de precio y búsqueda por nombre
    - Los resultados deben cumplir ambos criterios
    """
    # Create test activities
    activities = [
        Activity(
            titulo="Tour de Vinos Económico",
            descripcion="Tour de vinos accesible",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.00"),
        ),
        Activity(
            titulo="Tour de Vinos Premium",
            descripcion="Tour de vinos de lujo",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("5000.00"),
        ),
        Activity(
            titulo="Experiencia Gastronómica",
            descripcion="Experiencia culinaria",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("3000.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by search="vinos" AND max_precio=2000
    response = await client.get(
        "/api/v1/activities/", 
        params={"search": "vinos", "max_precio": 2000}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    
    # Should only return the cheaper wine tour
    assert result[0]["titulo"] == "Tour de Vinos Económico"
    assert Decimal(str(result[0]["precio"])) == Decimal("1500.00")


@pytest.mark.asyncio
async def test_filter_activities_by_all_filters_combined(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that all filters (search, tipo, price) can be combined.
    
    Acceptance criteria:
    - El sistema debe permitir combinar todos los filtros disponibles
    - Los resultados deben cumplir todos los criterios especificados
    """
    # Create diverse test activities
    activities = [
        Activity(
            titulo="Hotel Vista Hermosa",
            descripcion="Hotel con excelente vista",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("3000.00"),
        ),
        Activity(
            titulo="Hotel Plaza Central",
            descripcion="Hotel céntrico",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("5000.00"),
        ),
        Activity(
            titulo="Hostel Vista Bonita",
            descripcion="Hostel económico",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("1000.00"),
        ),
        Activity(
            titulo="Experiencia Vista Panorámica",
            descripcion="Tour con vista",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("2500.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter by search="vista" AND tipo="alojamiento" AND 2000 <= precio <= 4000
    response = await client.get(
        "/api/v1/activities/", 
        params={
            "search": "vista",
            "tipo": "alojamiento",
            "min_precio": 2000,
            "max_precio": 4000
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    
    # Should only return Hotel Vista Hermosa
    assert result[0]["titulo"] == "Hotel Vista Hermosa"
    assert result[0]["tipo"] == ActivityType.ALOJAMIENTO.value
    assert Decimal(str(result[0]["precio"])) == Decimal("3000.00")


@pytest.mark.asyncio
async def test_filter_activities_without_price_filter_returns_all(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that not providing price parameters returns all activities.
    
    Acceptance criteria:
    - Si no se especifica un rango de precios, deben mostrarse todas las actividades
    """
    # Create test activities with different prices
    activities = [
        Activity(
            titulo="Actividad 1",
            descripcion="Precio 1000",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
        ),
        Activity(
            titulo="Actividad 2",
            descripcion="Precio 5000",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("5000.00"),
        ),
        Activity(
            titulo="Actividad 3",
            descripcion="Precio 10000",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("10000.00"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Request without price parameters
    response = await client.get("/api/v1/activities/")
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 3


@pytest.mark.asyncio
async def test_filter_activities_by_price_with_decimal_values(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that price filter works correctly with decimal values.
    
    Acceptance criteria:
    - El sistema debe aceptar valores decimales para los precios
    """
    # Create test activities with decimal prices
    activities = [
        Activity(
            titulo="Actividad 1",
            descripcion="Precio con decimales",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1500.50"),
        ),
        Activity(
            titulo="Actividad 2",
            descripcion="Precio con decimales",
            tipo=ActivityType.CULINARIO,
            precio=Decimal("2500.75"),
        ),
        Activity(
            titulo="Actividad 3",
            descripcion="Precio con decimales",
            tipo=ActivityType.ALOJAMIENTO,
            precio=Decimal("3500.25"),
        ),
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Filter with decimal values: 1500.5 <= precio <= 2500.75
    response = await client.get(
        "/api/v1/activities/", 
        params={"min_precio": 1500.5, "max_precio": 2500.75}
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2
    
    titles = [a["titulo"] for a in result]
    assert "Actividad 1" in titles
    assert "Actividad 2" in titles
    assert "Actividad 3" not in titles
