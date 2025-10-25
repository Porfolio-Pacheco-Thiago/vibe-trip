from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.establishment_opening_hours import EstablishmentOpeningHours
from vibetrip_backend.schemas.establishment_opening_hours import (
    OpeningHoursCreate,
    OpeningHoursOut,
    OpeningHoursUpdate,
)

router = APIRouter()


@router.post(
    "",
    response_model=OpeningHoursOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear horarios de apertura",
)
async def create_opening_hours(
    data: OpeningHoursCreate,
    db: AsyncSession = Depends(get_session),
):
    # Check if establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == data.establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(status_code=404, detail="Establecimiento no encontrado")

    # Check if opening hours already exist for this establishment
    result = await db.execute(
        select(EstablishmentOpeningHours).where(
            EstablishmentOpeningHours.establishment_id == data.establishment_id
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Los horarios ya existen para este establecimiento. Use PUT para actualizar.",
        )

    # Create opening hours
    opening_hours = EstablishmentOpeningHours(
        establishment_id=data.establishment_id,
        monday_open_hour=data.monday_open_hour,
        monday_close_hour=data.monday_close_hour,
        tuesday_open_hour=data.tuesday_open_hour,
        tuesday_close_hour=data.tuesday_close_hour,
        wednesday_open_hour=data.wednesday_open_hour,
        wednesday_close_hour=data.wednesday_close_hour,
        thursday_open_hour=data.thursday_open_hour,
        thursday_close_hour=data.thursday_close_hour,
        friday_open_hour=data.friday_open_hour,
        friday_close_hour=data.friday_close_hour,
        saturday_open_hour=data.saturday_open_hour,
        saturday_close_hour=data.saturday_close_hour,
        sunday_open_hour=data.sunday_open_hour,
        sunday_close_hour=data.sunday_close_hour,
    )
    db.add(opening_hours)
    await db.commit()
    await db.refresh(opening_hours)
    return opening_hours


@router.put(
    "/{establishment_id}",
    response_model=OpeningHoursOut,
    summary="Actualizar horarios de apertura",
)
async def update_opening_hours(
    establishment_id: int,
    data: OpeningHoursUpdate,
    db: AsyncSession = Depends(get_session),
):
    # Check if establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(status_code=404, detail="Establecimiento no encontrado")

    # Check if opening hours exist for this establishment
    result = await db.execute(
        select(EstablishmentOpeningHours).where(
            EstablishmentOpeningHours.establishment_id == establishment_id
        )
    )
    opening_hours = result.scalar_one_or_none()
    if not opening_hours:
        raise HTTPException(
            status_code=404,
            detail="Horarios no encontrados. Use POST para crearlos.",
        )

    # Update opening hours
    opening_hours.monday_open_hour = data.monday_open_hour
    opening_hours.monday_close_hour = data.monday_close_hour
    opening_hours.tuesday_open_hour = data.tuesday_open_hour
    opening_hours.tuesday_close_hour = data.tuesday_close_hour
    opening_hours.wednesday_open_hour = data.wednesday_open_hour
    opening_hours.wednesday_close_hour = data.wednesday_close_hour
    opening_hours.thursday_open_hour = data.thursday_open_hour
    opening_hours.thursday_close_hour = data.thursday_close_hour
    opening_hours.friday_open_hour = data.friday_open_hour
    opening_hours.friday_close_hour = data.friday_close_hour
    opening_hours.saturday_open_hour = data.saturday_open_hour
    opening_hours.saturday_close_hour = data.saturday_close_hour
    opening_hours.sunday_open_hour = data.sunday_open_hour
    opening_hours.sunday_close_hour = data.sunday_close_hour

    await db.commit()
    await db.refresh(opening_hours)
    return opening_hours

@router.get(
    "/{establishment_id}",
    response_model=OpeningHoursOut,
    summary="Obtener horarios de apertura",
)
async def get_opening_hours(
    establishment_id: int,
    db: AsyncSession = Depends(get_session),
):
    # Check if establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(status_code=404, detail="Establecimiento no encontrado")

    # Check if opening hours exist for this establishment
    result = await db.execute(
        select(EstablishmentOpeningHours).where(
            EstablishmentOpeningHours.establishment_id == establishment_id
        )
    )

    opening_hours = result.scalar_one_or_none()
    if not opening_hours:
        raise HTTPException(status_code=404, detail="Horarios no encontrados")

    return opening_hours