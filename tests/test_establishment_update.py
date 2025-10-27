"""Tests for establishment name editing functionality (US-24)."""

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.core.security import hash_password, create_access_token
from vibetrip_backend.core.roles import ROLES


@pytest.mark.asyncio
async def test_update_establishment_name_success(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an establishment can successfully update its own name.

    Acceptance criteria:
    - El dueño debe disponer de un campo para ingresar o modificar el nombre del local
    - Al guardar los cambios, el nuevo nombre debe quedar registrado en el perfil
    - El nombre definido o editado debe mostrarse en la información pública del local
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Restaurant Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token for the establishment
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Update the name
    new_name = "Updated Restaurant Name"
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": new_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["name"] == new_name

    # Verify the change persisted in the database
    await db_session.refresh(establishment)
    assert establishment.name == new_name


@pytest.mark.asyncio
async def test_update_establishment_not_found(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating when the authenticated establishment no longer exists returns 404.

    Acceptance criteria:
    - Si el establecimiento no existe, debe devolver error 404
    """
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

    # Simulate the establishment being deleted before the update
    await db_session.delete(establishment)
    await db_session.commit()

    response = await client.put(
        "/api/v1/auth/me",
        json={"name": "New Name"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 404
    assert "Establecimiento no encontrado" in response.json()["detail"]


@pytest.mark.asyncio
async def test_update_only_own_establishment(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that an establishment can only update its own data and not affect others."""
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

    # Update using /me should only change establishment1
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": "My Own New Name"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(establishment1)
    await db_session.refresh(establishment2)
    assert establishment1.name == "My Own New Name"
    assert establishment2.name == "Restaurant Two"


@pytest.mark.asyncio
async def test_update_establishment_empty_name_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that empty names are rejected.

    Acceptance criteria:
    - El nombre no debe admitirse vacío
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Try to update with empty name
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": ""},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    # Verify the original name wasn't changed
    await db_session.refresh(establishment)
    assert establishment.name == "Original Name"


@pytest.mark.asyncio
async def test_update_establishment_name_max_length(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that name respects the maximum length of 150 characters.

    Acceptance criteria:
    - El nombre debe tener un máximo de 150 caracteres
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Test with exactly 150 characters (should succeed)
    valid_name = "A" * 150
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": valid_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["name"] == valid_name

    # Test with 151 characters (should fail)
    invalid_name = "B" * 151
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": invalid_name},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    # Verify the name wasn't changed to the invalid one
    await db_session.refresh(establishment)
    assert establishment.name == valid_name


@pytest.mark.asyncio
async def test_update_establishment_with_null_name_untouched(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that when name is null/not provided, establishment data remains untouched.

    Acceptance criteria:
    - Si el nombre es null, los datos del establecimiento no deben modificarse
    """
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Create access token
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Try to update without providing a name field
    response = await client.put(
        "/api/v1/auth/me",
        json={},
        headers={"Authorization": f"Bearer {token}"},
    )

    # The endpoint should succeed but not change anything
    assert response.status_code == 200

    # Verify the name wasn't changed
    await db_session.refresh(establishment)
    assert establishment.name == "Original Name"


@pytest.mark.asyncio
async def test_update_establishment_without_authentication(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that updating without authentication returns 403/401."""
    # Create an establishment
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    # Try to update without token
    response = await client.put(
        "/api/v1/auth/me",
        json={"name": "Hacked Name"},
    )

    assert response.status_code == 403

    # Verify the name wasn't changed
    await db_session.refresh(establishment)
    assert establishment.name == "Original Name"


@pytest.mark.asyncio
async def test_update_establishment_whitespace_name_rejected(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that names with only whitespace are rejected."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    response = await client.put(
        "/api/v1/auth/me",
        json={"name": "   "},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_update_establishment_with_explicit_null_name_untouched(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that sending an explicit null for the name does not change it."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)
    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    response = await client.put(
        "/api/v1/auth/me",
        json={"name": None},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    await db_session.refresh(establishment)
    assert establishment.name == "Original Name"


@pytest.mark.asyncio
async def test_update_establishment_by_tourist_forbidden(
    client: AsyncClient, db_session: AsyncSession
):
    """Test that a user with a TOURIST role cannot update an establishment."""
    from vibetrip_backend.models.tourist import Tourist

    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    tourist = Tourist(
        email="tourist@example.com", hashed_password=hash_password("touristpass")
    )
    db_session.add_all([establishment, tourist])
    await db_session.commit()
    await db_session.refresh(tourist)

    # Create token for the tourist
    token = create_access_token(sub=str(tourist.id), role=ROLES.TOURIST)

    response = await client.put(
        "/api/v1/auth/me",
        json={"name": "Tourist Hack"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 403


@pytest.mark.asyncio
async def test_update_establishment_cannot_change_own_email(
    client: AsyncClient, db_session: AsyncSession
):
    """Establishments cannot change their account email via /me update."""
    original_email = "restaurant6@example.com"
    establishment = Establishment(
        email=original_email,
        hashed_password=hash_password("password123"),
        name="Original Name",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    # Attempt to change the email (field not allowed by schema, should be ignored)
    response = await client.put(
        "/api/v1/auth/me",
        json={"email": "newemail@example.com"},
        headers={"Authorization": f"Bearer {token}"},
    )

    # Endpoint succeeds, but email must remain unchanged
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == original_email

    await db_session.refresh(establishment)
    assert establishment.email == original_email


@pytest.mark.asyncio
async def test_update_establishment_contact_phone_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An establishment can update its contact_phone with a valid format."""
    establishment = Establishment(
        email="restaurant@example.com",
        hashed_password=hash_password("password123"),
        name="Original Restaurant Name",
        contact_phone=None,
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    new_phone = "+54 (11) 1234-5678"
    response = await client.put(
        "/api/v1/auth/me",
        json={"contact_phone": new_phone},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["contact_phone"] == new_phone

    await db_session.refresh(establishment)
    assert establishment.contact_phone == new_phone


@pytest.mark.asyncio
async def test_update_establishment_contact_phone_invalid_length(
    client: AsyncClient, db_session: AsyncSession
):
    """Phone numbers with fewer than 10 digits are rejected (422) and unchanged in DB."""
    establishment = Establishment(
        email="restaurant2@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        contact_phone="1111111111",  # valid baseline (10 digits)
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    invalid_phone = "123-456-789"  # 9 digits
    response = await client.put(
        "/api/v1/auth/me",
        json={"contact_phone": invalid_phone},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    await db_session.refresh(establishment)
    assert establishment.contact_phone == "1111111111"


@pytest.mark.asyncio
async def test_update_establishment_contact_phone_invalid_chars(
    client: AsyncClient, db_session: AsyncSession
):
    """Phone numbers with invalid characters are rejected (422)."""
    establishment = Establishment(
        email="restaurant3@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        contact_phone="2222222222",
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    invalid_phone = "abc-123-4567"
    response = await client.put(
        "/api/v1/auth/me",
        json={"contact_phone": invalid_phone},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 422

    await db_session.refresh(establishment)
    assert establishment.contact_phone == "2222222222"


@pytest.mark.asyncio
async def test_update_establishment_contact_email_success(
    client: AsyncClient, db_session: AsyncSession
):
    """An establishment can update its contact_email with a valid email address."""
    establishment = Establishment(
        email="restaurant4@example.com",
        hashed_password=hash_password("password123"),
        name="Original Name",
        contact_email=None,
    )
    db_session.add(establishment)
    await db_session.commit()
    await db_session.refresh(establishment)

    token = create_access_token(sub=str(establishment.id), role=ROLES.ESTABLISHMENT)

    new_email = "contact@resto.com"
    response = await client.put(
        "/api/v1/auth/me",
        json={"contact_email": new_email},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["contact_email"] == new_email

    await db_session.refresh(establishment)
    assert establishment.contact_email == new_email