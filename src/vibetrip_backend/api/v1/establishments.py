from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import re

from vibetrip_backend.core.security import get_current_establishment, hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.establishment import (
    EstablishmentCreate,
    EstablishmentOut,
)

router = APIRouter()


@router.post(
    "",
    response_model=EstablishmentOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear establecimiento",
)
async def create_establishment(
    data: EstablishmentCreate,
    db: AsyncSession = Depends(get_session),
):
    result = await db.execute(
        select(Establishment).where(Establishment.email.ilike(data.email))
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Check password constraints
    if len(data.password) < 8:
        raise HTTPException(status_code=422, detail="La contraseña debe tener al menos 8 caracteres")
    if len(data.password) > 255:
        raise HTTPException(status_code=422, detail="La contraseña no debe exceder los 255 caracteres")
    if not re.search(r'[0-9]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un número")
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|`~]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un carácter especial")

    obj = Establishment(
        email=data.email, hashed_password=hash_password(data.password), name=data.name
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj