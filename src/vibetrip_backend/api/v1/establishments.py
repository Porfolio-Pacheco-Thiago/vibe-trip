from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password
from vibetrip_backend.core.security import get_current_establishment
import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.establishment import EstablishmentCreate, EstablishmentOut, EstablishmentAttributes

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
        select(Establishment).where(Establishment.email == data.email)
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Crear
    obj = Establishment(
        email=data.email,
        hashed_password=hash_password(data.password),
        name = data.name
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.put("/{establishment_id}", response_model=EstablishmentAttributes)
async def update_establishment_name(
    establishment_id: int,
    payload: EstablishmentAttributes,
    current_user: Establishment = Depends(security.get_current_establishment),
    db: AsyncSession = Depends(get_session),
):

    result = await db.execute(select(Establishment).where(Establishment.id == establishment_id))
    establishment = result.scalars().first()

    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado"
        )
    
    if payload.name:
        establishment.name = payload.name

    await db.commit()
    await db.refresh(establishment)

    return establishment