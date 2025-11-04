"""Tests for activity location filtering functionality (US-6)."""

from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.security import hash_password


@pytest.mark.asyncio
async def test_filter_activities_by_bounding_box(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering by bounding box returns only activities within the box.
    
    Acceptance criteria:
    - El usuario debe disponer de una opción para seleccionar ubicación
    - Al aplicar el filtro, deben mostrarse únicamente actividades correspondientes a la ubicación seleccionada
    """
    # Create establishments with different locations
    # Buenos Aires, Argentina (approx -34.6, -58.4)
    establishment1 = Establishment(
        email="buenosaires@example.com",
        hashed_password=hash_password("password123"),
        name="Buenos Aires Restaurant",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    # Córdoba, Argentina (approx -31.4, -64.2)
    establishment2 = Establishment(
        email="cordoba@example.com",
        hashed_password=hash_password("password123"),
        name="Córdoba Hotel",
        latitude=-31.4201,
        longitude=-64.1888,
    )
    
    # Mendoza, Argentina (approx -32.9, -68.8)
    establishment3 = Establishment(
        email="mendoza@example.com",
        hashed_password=hash_password("password123"),
        name="Mendoza Winery",
        latitude=-32.8895,
        longitude=-68.8458,
    )
    
    db_session.add_all([establishment1, establishment2, establishment3])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    await db_session.refresh(establishment3)
    
    # Create activities for each establishment
    activity1 = Activity(
        titulo="Tour Buenos Aires",
        descripcion="City tour in Buenos Aires",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        establishment_id=establishment1.id,
    )
    
    activity2 = Activity(
        titulo="Hotel Córdoba",
        descripcion="Stay in Córdoba",
        tipo=ActivityType.ALOJAMIENTO,
        precio=Decimal("5000.00"),
        establishment_id=establishment2.id,
    )
    
    activity3 = Activity(
        titulo="Wine Tasting Mendoza",
        descripcion="Wine tour in Mendoza",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("3500.00"),
        establishment_id=establishment3.id,
    )
    
    db_session.add_all([activity1, activity2, activity3])
    await db_session.commit()
    
    # Filter by bounding box around Buenos Aires area
    # Roughly covers Buenos Aires but not Córdoba or Mendoza
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Tour Buenos Aires"


@pytest.mark.asyncio
async def test_filter_activities_by_bounding_box_multiple_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that bounding box can return multiple activities."""
    # Create establishments in nearby locations
    establishment1 = Establishment(
        email="place1@example.com",
        hashed_password=hash_password("password123"),
        name="Place 1",
        latitude=-34.60,
        longitude=-58.38,
    )
    
    establishment2 = Establishment(
        email="place2@example.com",
        hashed_password=hash_password("password123"),
        name="Place 2",
        latitude=-34.61,
        longitude=-58.39,
    )
    
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    
    activity1 = Activity(
        titulo="Activity 1",
        descripcion="Description 1",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment1.id,
    )
    
    activity2 = Activity(
        titulo="Activity 2",
        descripcion="Description 2",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("2000.00"),
        establishment_id=establishment2.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Bounding box that includes both establishments
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -34.62,
            "max_lat": -34.59,
            "min_lng": -58.40,
            "max_lng": -58.37,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2


@pytest.mark.asyncio
async def test_filter_activities_by_bounding_box_no_results(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that bounding box returns empty list when no activities match.
    
    Acceptance criteria:
    - Si no existen actividades en la ubicación seleccionada, debe mostrarse un mensaje claro sin resultados
    """
    # Create establishment outside the bounding box
    establishment = Establishment(
        email="faraway@example.com",
        hashed_password=hash_password("password123"),
        name="Far Away Place",
        latitude=-32.0,
        longitude=-64.0,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Far Away Activity",
        descripcion="Very far activity",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Bounding box that doesn't include the establishment
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 0
    assert result == []


@pytest.mark.asyncio
async def test_filter_activities_by_radius(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that filtering by radius returns only activities within the radius.
    
    Acceptance criteria:
    - El usuario debe disponer de una opción para seleccionar ubicación
    - Al aplicar el filtro, deben mostrarse únicamente actividades correspondientes a la ubicación seleccionada
    """
    # Create establishments at different distances from a center point
    # Center point: -34.6037, -58.3816 (Buenos Aires center)
    
    # Very close (within 5km)
    establishment1 = Establishment(
        email="nearby@example.com",
        hashed_password=hash_password("password123"),
        name="Nearby Place",
        latitude=-34.6100,  # About 0.7 km away
        longitude=-58.3900,
    )
    
    # Far away (more than 5km)
    establishment2 = Establishment(
        email="faraway@example.com",
        hashed_password=hash_password("password123"),
        name="Far Away Place",
        latitude=-34.7000,  # About 10+ km away
        longitude=-58.4500,
    )
    
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    
    activity1 = Activity(
        titulo="Nearby Activity",
        descripcion="Close activity",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment1.id,
    )
    
    activity2 = Activity(
        titulo="Far Activity",
        descripcion="Far activity",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("2000.00"),
        establishment_id=establishment2.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Filter by radius of 5km from center point
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Nearby Activity"


@pytest.mark.asyncio
async def test_filter_activities_by_radius_default(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that radius defaults to 5km when not specified."""
    establishment = Establishment(
        email="nearby@example.com",
        hashed_password=hash_password("password123"),
        name="Nearby Place",
        latitude=-34.6100,
        longitude=-58.3900,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Nearby Activity",
        descripcion="Close activity",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Filter without specifying radius (should default to 5km)
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1


@pytest.mark.asyncio
async def test_filter_activities_by_radius_custom(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that custom radius values work correctly."""
    # Create establishment at about 8km distance
    establishment = Establishment(
        email="medium@example.com",
        hashed_password=hash_password("password123"),
        name="Medium Distance Place",
        latitude=-34.6800,
        longitude=-58.4200,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity = Activity(
        titulo="Medium Distance Activity",
        descripcion="Medium distance activity",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Filter with 5km radius - should not find it
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
        }
    )
    
    assert response.status_code == 200
    assert len(response.json()) == 0
    
    # Filter with 15km radius - should find it
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 15,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Medium Distance Activity"


@pytest.mark.asyncio
async def test_location_filter_combined_with_tipo(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location filter can be combined with tipo filter.
    
    Acceptance criteria:
    - El filtro debe poder combinarse con el resto de criterios de búsqueda aplicados
    """
    establishment = Establishment(
        email="place@example.com",
        hashed_password=hash_password("password123"),
        name="Test Place",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity1 = Activity(
        titulo="Experience Activity",
        descripcion="Experience",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    activity2 = Activity(
        titulo="Culinary Activity",
        descripcion="Culinary",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("2000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Filter by location and tipo
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
            "tipo": "experiencia",
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Experience Activity"


@pytest.mark.asyncio
async def test_location_filter_combined_with_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location filter can be combined with price filter.
    
    Acceptance criteria:
    - El filtro debe poder combinarse con el resto de criterios de búsqueda aplicados
    """
    establishment = Establishment(
        email="place@example.com",
        hashed_password=hash_password("password123"),
        name="Test Place",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity1 = Activity(
        titulo="Cheap Activity",
        descripcion="Cheap",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    activity2 = Activity(
        titulo="Expensive Activity",
        descripcion="Expensive",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("5000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Filter by location and price
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
            "max_precio": 2000,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Cheap Activity"


@pytest.mark.asyncio
async def test_location_filter_combined_with_search(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location filter can be combined with search filter.
    
    Acceptance criteria:
    - El filtro debe poder combinarse con el resto de criterios de búsqueda aplicados
    """
    establishment = Establishment(
        email="place@example.com",
        hashed_password=hash_password("password123"),
        name="Test Place",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity1 = Activity(
        titulo="Wine Tasting Tour",
        descripcion="Wine tour",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
    )
    
    activity2 = Activity(
        titulo="City Tour",
        descripcion="City tour",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("2000.00"),
        establishment_id=establishment.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Filter by location and search
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
            "search": "wine",
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Wine Tasting Tour"


@pytest.mark.asyncio
async def test_location_filter_combined_with_all_filters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location filter can be combined with all other filters.
    
    Acceptance criteria:
    - El filtro debe poder combinarse con el resto de criterios de búsqueda aplicados
    """
    establishment = Establishment(
        email="place@example.com",
        hashed_password=hash_password("password123"),
        name="Test Place",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    activity1 = Activity(
        titulo="Premium Wine Tour",
        descripcion="Premium wine tasting",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("3000.00"),
        establishment_id=establishment.id,
        calificacion=Decimal("4.5"),
    )
    
    activity2 = Activity(
        titulo="Budget Wine Tour",
        descripcion="Budget wine tasting",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment.id,
        calificacion=Decimal("3.0"),
    )
    
    activity3 = Activity(
        titulo="Premium City Tour",
        descripcion="Premium city tour",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("3000.00"),
        establishment_id=establishment.id,
        calificacion=Decimal("4.5"),
    )
    
    db_session.add_all([activity1, activity2, activity3])
    await db_session.commit()
    
    # Filter by location, search, tipo, price, and rating
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
            "search": "wine",
            "tipo": "experiencia",
            "min_precio": 2000,
            "min_calificacion": 4.0,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 1
    assert result[0]["titulo"] == "Premium Wine Tour"


@pytest.mark.asyncio
async def test_cannot_use_both_location_filters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that using both location filter types returns an error."""
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
            "lat": -34.6037,
            "lng": -58.3816,
        }
    )
    
    assert response.status_code == 400
    assert "ambos filtros" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_bounding_box_requires_all_parameters(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that bounding box filter requires all four parameters."""
    # Missing max_lat
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "min_lng": -59.0,
            "max_lng": -58.0,
        }
    )
    
    assert response.status_code == 400
    assert "bounding box" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_radius_filter_requires_lat_and_lng(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that radius filter requires both lat and lng."""
    # Missing lng
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "radius": 5,
        }
    )
    
    assert response.status_code == 400
    assert "radio" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_bounding_box_validates_latitude_order(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that min_lat must be less than or equal to max_lat."""
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -34.0,
            "max_lat": -35.0,  # Invalid: max < min
            "min_lng": -59.0,
            "max_lng": -58.0,
        }
    )
    
    assert response.status_code == 400
    assert "min_lat" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_bounding_box_validates_longitude_order(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that min_lng must be less than or equal to max_lng."""
    response = await client.get(
        "/api/v1/activities/",
        params={
            "min_lat": -35.0,
            "max_lat": -34.0,
            "min_lng": -58.0,
            "max_lng": -59.0,  # Invalid: max < min
        }
    )
    
    assert response.status_code == 400
    assert "min_lng" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_location_filter_without_filter_returns_all(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that not providing location filter returns all activities.
    
    Acceptance criteria:
    - El usuario debe poder quitar el filtro y volver a ver las actividades sin discriminación por ubicación
    """
    # Create establishments in different locations
    establishment1 = Establishment(
        email="place1@example.com",
        hashed_password=hash_password("password123"),
        name="Place 1",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    establishment2 = Establishment(
        email="place2@example.com",
        hashed_password=hash_password("password123"),
        name="Place 2",
        latitude=-31.4201,
        longitude=-64.1888,
    )
    
    db_session.add_all([establishment1, establishment2])
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    
    activity1 = Activity(
        titulo="Activity 1",
        descripcion="Description 1",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=establishment1.id,
    )
    
    activity2 = Activity(
        titulo="Activity 2",
        descripcion="Description 2",
        tipo=ActivityType.CULINARIO,
        precio=Decimal("2000.00"),
        establishment_id=establishment2.id,
    )
    
    db_session.add_all([activity1, activity2])
    await db_session.commit()
    
    # Request without location filter - should return all activities
    response = await client.get("/api/v1/activities/")
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 2


@pytest.mark.asyncio
async def test_location_filter_with_pagination(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that location filter works with pagination."""
    establishment = Establishment(
        email="place@example.com",
        hashed_password=hash_password("password123"),
        name="Test Place",
        latitude=-34.6037,
        longitude=-58.3816,
    )
    
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    
    # Create 10 activities
    activities = [
        Activity(
            titulo=f"Activity {i}",
            descripcion=f"Description {i}",
            tipo=ActivityType.EXPERIENCIA,
            precio=Decimal("1000.00"),
            establishment_id=establishment.id,
        )
        for i in range(10)
    ]
    
    db_session.add_all(activities)
    await db_session.commit()
    
    # Get first 5 with location filter
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
            "limit": 5,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 5
    
    # Get next 5
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
            "skip": 5,
            "limit": 5,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 5


@pytest.mark.asyncio
async def test_activity_without_establishment_not_included_in_location_filter(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that activities without an establishment are excluded from location filters."""
    # Create an activity without an establishment
    activity = Activity(
        titulo="Standalone Activity",
        descripcion="Activity without establishment",
        tipo=ActivityType.EXPERIENCIA,
        precio=Decimal("1000.00"),
        establishment_id=None,
    )
    
    db_session.add(activity)
    await db_session.commit()
    
    # Apply location filter
    response = await client.get(
        "/api/v1/activities/",
        params={
            "lat": -34.6037,
            "lng": -58.3816,
            "radius": 5,
        }
    )
    
    assert response.status_code == 200
    result = response.json()
    assert len(result) == 0  # Should not include standalone activity
