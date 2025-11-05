from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import re

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.tourist import TouristCreate, TouristOut

import random
import string
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete
from sqlalchemy.future import select
from vibetrip_backend.core.mailer import send_email

router = APIRouter()


async def delete_expired_tourists(db: AsyncSession):
    """
    Borra turistas no verificados cuyo código de verificación ya expiró.
    """
    try:
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Solo borramos turistas NO verificados con código expirado
        await db.execute(
            delete(Tourist)
            .where(Tourist.code_expiration <= now)
            .where(Tourist.is_verified == False)
        )
        await db.commit()
    except Exception as e:
        # No fallar el registro si la limpieza falla
        await db.rollback()
        # Log el error pero continuar
        pass

def generate_verification_code(length: int = 6) -> str:
    """Genera un código alfanumérico aleatorio"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

@router.post(
    "",
    response_model=TouristOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear turista",
)
async def create_tourist(
    data: TouristCreate,
    db: AsyncSession = Depends(get_session),
):
    await delete_expired_tourists(db)
    # Validar email único
    result = await db.execute(select(Tourist).where(Tourist.email.ilike(data.email)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Validar contraseña
    if len(data.password) < 8:
        raise HTTPException(status_code=422, detail="La contraseña debe tener al menos 8 caracteres")
    if len(data.password) > 255:
        raise HTTPException(status_code=422, detail="La contraseña no debe exceder los 255 caracteres")
    if not re.search(r'[0-9]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un número")
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|`~]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un carácter especial")

    # Crear código de verificación y expiración
    code = generate_verification_code()
    expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(tzinfo=None)

    obj = Tourist(
        email=data.email,
        hashed_password=hash_password(data.password),
        verification_code=code,
        code_expiration=expiration,
        is_verified=False,
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)

    # Enviar email con código
    await send_email(
        to_email=obj.email,
        subject="Verifica tu cuenta",
        body=f"Tu código de verificación es: {code}"
    )

    return obj
