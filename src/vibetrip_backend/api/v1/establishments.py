from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import hash_password, get_current_establishment
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.establishment import EstablishmentCreate, EstablishmentOut, EstablishmentUpdate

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
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return obj


@router.put(
    "/{establishment_id}",
    response_model=EstablishmentOut,
    summary="Actualizar información de contacto del establecimiento",
)
async def update_establishment(
    establishment_id: int,
    data: EstablishmentUpdate,
    db: AsyncSession = Depends(get_session),
    current_establishment: Establishment = Depends(get_current_establishment),
):
    """
    Actualizar información de contacto del establecimiento.
    
    Solo el propietario del establecimiento puede actualizar su información.
    - **contact_phone**: Número de teléfono con código de área (ej. +54 11 1234-5678)
    - **contact_email**: Email de contacto (puede ser diferente al email de la cuenta)
    """
    # Verificar que el establecimiento actual sea el mismo que se quiere actualizar
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este establecimiento"
        )
    
    # Obtener el establecimiento completo de la base de datos
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado"
        )
    
    # Actualizar solo los campos proporcionados
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(establishment, field, value)
    
    await db.commit()
    await db.refresh(establishment)
    return establishment
