from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.establishment import EstablishmentCreate, EstablishmentOut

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
    # ¿Email ya existe?
    result = await db.execute(
        select(Establishment).where(Establishment.email.ilike(data.email))
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Crear
    obj = Establishment(
        email=data.email,
        hashed_password=hash_password(data.password),
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj
