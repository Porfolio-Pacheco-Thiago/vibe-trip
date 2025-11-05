"""
Test para el endpoint de reenvío de código de verificación
"""
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta, timezone

from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.core.security import hash_password


@pytest.mark.asyncio
async def test_resend_verification_code_success(client: AsyncClient, db_session: AsyncSession):
    """Test: reenviar código de verificación para un usuario no verificado"""
    # Crear un turista no verificado
    tourist = Tourist(
        email="test_resend@example.com",
        hashed_password=hash_password("TestPassword123!"),
        verification_code="ABC123",
        code_expiration=datetime.now(timezone.utc) - timedelta(minutes=1),  # Código expirado
        is_verified=False,
    )
    db_session.add(tourist)
    await db_session.commit()

    # Reenviar código de verificación
    response = await client.post(
        "/api/v1/auth/verify/resend",
        params={"email": "test_resend@example.com"}
    )

    assert response.status_code == 200
    assert response.json()["message"] == "Código de verificación reenviado correctamente"

    # Verificar que el código fue actualizado en la base de datos
    await db_session.refresh(tourist)
    assert tourist.verification_code != "ABC123"
    assert tourist.code_expiration > datetime.now(timezone.utc).replace(tzinfo=None)


@pytest.mark.asyncio
async def test_resend_verification_code_email_not_found(client: AsyncClient):
    """Test: intentar reenviar código para un email no registrado"""
    response = await client.post(
        "/api/v1/auth/verify/resend",
        params={"email": "noexiste@example.com"}
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Email no registrado"


@pytest.mark.asyncio
async def test_resend_verification_code_already_verified(client: AsyncClient, db_session: AsyncSession):
    """Test: intentar reenviar código para una cuenta ya verificada"""
    # Crear un turista ya verificado
    tourist = Tourist(
        email="verified@example.com",
        hashed_password=hash_password("TestPassword123!"),
        verification_code=None,
        code_expiration=None,
        is_verified=True,
    )
    db_session.add(tourist)
    await db_session.commit()

    # Intentar reenviar código de verificación
    response = await client.post(
        "/api/v1/auth/verify/resend",
        params={"email": "verified@example.com"}
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cuenta ya verificada"


@pytest.mark.asyncio
async def test_resend_verification_code_for_establishment(client: AsyncClient, db_session: AsyncSession):
    """Test: reenviar código de verificación para un establecimiento"""
    from vibetrip_backend.models.establishment import Establishment
    
    # Crear un establecimiento no verificado
    establishment = Establishment(
        email="establishment_resend@example.com",
        hashed_password=hash_password("TestPassword123!"),
        name="Test Establishment",
        verification_code="XYZ789",
        code_expiration=datetime.now(timezone.utc) - timedelta(minutes=1),
        is_verified=False,
    )
    db_session.add(establishment)
    await db_session.commit()

    # Reenviar código de verificación
    response = await client.post(
        "/api/v1/auth/verify/resend",
        params={"email": "establishment_resend@example.com"}
    )

    assert response.status_code == 200
    assert response.json()["message"] == "Código de verificación reenviado correctamente"

    # Verificar que el código fue actualizado
    await db_session.refresh(establishment)
    assert establishment.verification_code != "XYZ789"
    assert establishment.code_expiration > datetime.now(timezone.utc).replace(tzinfo=None)
