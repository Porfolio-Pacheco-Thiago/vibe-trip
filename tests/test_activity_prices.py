"""Tests for activity price management functionality (US-30)."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from decimal import Decimal

from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.activity_types import ActivityType
from vibetrip_backend.core.security import hash_password, create_access_token
from vibetrip_backend.core.roles import ROLES


@pytest.mark.asyncio
async def test_create_activity_with_valid_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that activities can be created with valid positive prices.

    Acceptance criteria:
    - El dueño debe disponer de un campo para ingresar el precio de cada servicio o actividad
    - El precio debe aceptarse únicamente en valores numéricos válidos
    - El precio se representa en USD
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

    # Create an activity with a valid price
    response = await client.post(
        "/api/v1/activities/",
        json={
            "titulo": "Degustación de Vinos Premium",
            "descripcion": "Experiencia de degustación de vinos premium",
            "tipo": "experiencia",
            "ubicacion": "Mendoza, Argentina",
            "precio": "2500.50",
            "telefono": "+54 261 123-4567",
            "email": "info@bodega.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["titulo"] == "Degustación de Vinos Premium"
    assert Decimal(str(data["precio"])) == Decimal("2500.50")


@pytest.mark.asyncio
async def test_create_activity_with_negative_price_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that negative prices are rejected.

    Acceptance criteria:
    - No debe permitirse ingresar precios negativos ni nulos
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

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Try to create an activity with a negative price
    response = await client.post(
        "/api/v1/activities/",
        json={
            "titulo": "Actividad con Precio Negativo",
            "descripcion": "Esta actividad no debería crearse",
            "tipo": "experiencia",
            "ubicacion": "Buenos Aires, Argentina",
            "precio": "-100.00",
            "telefono": "+54 11 1234-5678",
            "email": "info@actividad.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    assert "precio" in response.json()["detail"][0]["loc"]


@pytest.mark.asyncio
async def test_create_activity_with_zero_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that zero prices are accepted (free activities).

    Acceptance criteria:
    - El precio debe aceptarse únicamente en valores numéricos válidos
    """
    # Create an establishment
    establishment = Establishment(
        email="cultural@example.com",
        hashed_password=hash_password("password123"),
        name="Centro Cultural",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Create a free activity (price = 0)
    response = await client.post(
        "/api/v1/activities/",
        json={
            "titulo": "Tour Gratuito del Centro Histórico",
            "descripcion": "Visita guiada gratuita por el centro",
            "tipo": "experiencia",
            "ubicacion": "Córdoba, Argentina",
            "precio": "0.00",
            "telefono": "+54 351 987-6543",
            "email": "info@centro.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert Decimal(str(data["precio"])) == Decimal("0.00")


@pytest.mark.asyncio
async def test_update_activity_price(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that establishments can update activity prices.

    Acceptance criteria:
    - El dueño debe poder actualizar los precios en cualquier momento
    - Al guardar los cambios, los precios deben quedar registrados en el perfil del establecimiento
    - El dueño debe recibir confirmación de que los precios fueron guardados correctamente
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

    # Create an activity
    activity = Activity(
        titulo="Cena Especial",
        descripcion="Cena con menú especial",
        tipo=ActivityType.CULINARIO,
        ubicacion="Buenos Aires",
        precio=Decimal("1500.00"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update the price
    new_price = "2000.00"
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"precio": new_price},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert Decimal(str(data["precio"])) == Decimal(new_price)

    # Verify the change persisted in the database
    await db_session.refresh(activity)
    assert activity.precio == Decimal(new_price)


@pytest.mark.asyncio
async def test_update_activity_with_negative_price_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating to a negative price is rejected.

    Acceptance criteria:
    - No debe permitirse ingresar precios negativos ni nulos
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

    # Create an activity
    activity = Activity(
        titulo="Actividad Original",
        descripcion="Descripción original",
        tipo=ActivityType.EXPERIENCIA,
        ubicacion="Buenos Aires",
        precio=Decimal("1500.00"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Try to update with a negative price
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"precio": "-500.00"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    
    # Verify the price wasn't changed
    await db_session.refresh(activity)
    assert activity.precio == Decimal("1500.00")


@pytest.mark.asyncio
async def test_update_another_establishment_activity_forbidden(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an establishment cannot update another establishment's activity.

    Acceptance criteria:
    - Un establecimiento no puede editar actividades de otro establecimiento
    """
    # Create two establishments
    establishment1 = Establishment(
        email="establishment1@example.com",
        hashed_password=hash_password("password123"),
        name="Establishment One",
    )
    establishment2 = Establishment(
        email="establishment2@example.com",
        hashed_password=hash_password("password456"),
        name="Establishment Two",
    )
    db_session.add(establishment1)
    db_session.add(establishment2)
    await db_session.commit()
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)

    # Create an activity owned by establishment2
    activity = Activity(
        titulo="Actividad de Establishment 2",
        descripcion="Esta actividad pertenece a establishment 2",
        tipo=ActivityType.EXPERIENCIA,
        ubicacion="Buenos Aires",
        precio=Decimal("1000.00"),
        establishment_id=establishment2.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    # Create token for establishment1
    token = create_access_token(sub=str(establishment1.id), role=ROLES.ESTABLISHMENT)

    # Try to update establishment2's activity using establishment1's token
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"precio": "5000.00"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403
    assert "No tienes permiso" in response.json()["detail"]

    # Verify the price wasn't changed
    await db_session.refresh(activity)
    assert activity.precio == Decimal("1000.00")


@pytest.mark.asyncio
async def test_update_activity_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating a non-existent activity returns 404."""
    # Create an establishment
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

    # Try to update a non-existent activity
    non_existent_id = 99999
    response = await client.put(
        f"/api/v1/activities/{non_existent_id}",
        json={"precio": "1000.00"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "no encontrada" in response.json()["detail"].lower()


@pytest.mark.asyncio
async def test_update_activity_generalistic(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that the update endpoint can update multiple fields at once.

    Acceptance criteria:
    - El endpoint PUT debe ser generalista (ActivityAttributes)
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

    # Create an activity
    activity = Activity(
        titulo="Actividad Original",
        descripcion="Descripción original",
        tipo=ActivityType.EXPERIENCIA,
        ubicacion="Buenos Aires",
        precio=Decimal("1500.00"),
        telefono="+54 11 1234-5678",
        email="old@example.com",
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update multiple fields at once
    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={
            "descripcion": "Nueva descripción actualizada",
            "precio": "2500.00",
            "telefono": "+54 11 9876-5432",
            "email": "new@example.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["descripcion"] == "Nueva descripción actualizada"
    assert Decimal(str(data["precio"])) == Decimal("2500.00")
    assert data["telefono"] == "+54 11 9876-5432"
    assert data["email"] == "new@example.com"
    # Verify titulo wasn't changed
    assert data["titulo"] == "Actividad Original"


@pytest.mark.asyncio
async def test_activity_price_displayed_in_public_info(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that defined prices are shown in public activity information.

    Acceptance criteria:
    - Los precios definidos deben mostrarse en la información pública de cada servicio o actividad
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

    # Create an activity with a price
    activity = Activity(
        titulo="Tour con Precio",
        descripcion="Tour turístico con precio definido",
        tipo=ActivityType.EXPERIENCIA,
        ubicacion="Buenos Aires",
        precio=Decimal("3500.00"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    # Get the activity (public endpoint - no auth required)
    response = await client.get(f"/api/v1/activities/{activity.id}")

    assert response.status_code == 200
    data = response.json()
    assert "precio" in data
    assert Decimal(str(data["precio"])) == Decimal("3500.00")


@pytest.mark.asyncio
async def test_create_activity_with_invalid_price_format_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that non-numeric price strings are rejected.

    Acceptance criteria:
    - El precio debe aceptarse únicamente en valores numéricos válidos
    """
    establishment = Establishment(
        email="test@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    response = await client.post(
        "/api/v1/activities/",
        json={
            "titulo": "Invalid Price Activity",
            "descripcion": "This should not be created",
            "tipo": "experiencia",
            "ubicacion": "Nowhere",
            "precio": "not-a-valid-price",
            "telefono": "1234567890",
            "email": "test@test.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    assert "precio" in response.json()["detail"][0]["loc"]


@pytest.mark.asyncio
async def test_create_activity_without_price_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that omitting the price field during creation is rejected.

    Acceptance criteria:
    - No debe permitirse ingresar precios negativos ni nulos
    """
    establishment = Establishment(
        email="test@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    response = await client.post(
        "/api/v1/activities/",
        json={
            "titulo": "No Price Activity",
            "descripcion": "This should not be created",
            "tipo": "experiencia",
            "ubicacion": "Nowhere",
            "telefono": "1234567890",
            "email": "test@test.com",
        },
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    assert "precio" in response.json()["detail"][0]["loc"]


@pytest.mark.asyncio
async def test_update_activity_with_invalid_price_format_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating with a non-numeric price string is rejected."""
    establishment = Establishment(
        email="test@example.com",
        hashed_password=hash_password("password123"),
        name="Test Establishment",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    activity = Activity(
        titulo="Original Activity",
        descripcion="Original description",
        tipo=ActivityType.EXPERIENCIA,
        ubicacion="Buenos Aires",
        precio=Decimal("1500.00"),
        establishment_id=establishment.id,
    )
    db_session.add(activity)
    await db_session.commit()
    await db_session.refresh(activity)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    response = await client.put(
        f"/api/v1/activities/{activity.id}",
        json={"precio": "not-a-price"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422
    assert "precio" in response.json()["detail"][0]["loc"]
