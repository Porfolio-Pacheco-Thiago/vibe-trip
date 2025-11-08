from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.schemas.tours_agency import (
    LocationUpdate,
    ToursAgencyAttributes,
    ToursAgencyCreate,
    ToursAgencyOut,
)

router = APIRouter()


@router.post("/", response_model=ToursAgencyOut, status_code=status.HTTP_201_CREATED)
async def create_tours_agency(
    payload: ToursAgencyCreate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a new tours agency.
    
    The tours agency will be associated with the authenticated owner.
    """
    if payload.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear una agencia de tours para otro dueño",
        )

    tours_agency = ToursAgency(
        owner_id=payload.owner_id,
        description=payload.description,
        title=payload.title,
        contact_email=payload.contact_email,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    db.add(tours_agency)
    try:
        await db.commit()
        await db.refresh(tours_agency)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear la agencia de tours",
        )

    return tours_agency


@router.get("/owner/{owner_id}", response_model=List[ToursAgencyOut])
async def get_owner_tours_agencies(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get all tours agencies owned by a specific owner.
    
    Returns a list of all tours agencies associated with the given owner ID.
    """
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.owner_id == owner_id)
    )
    tours_agencies = result.scalars().all()
    
    return list(tours_agencies)


@router.get("/{tours_agency_id}", response_model=ToursAgencyOut)
async def get_tours_agency(
    tours_agency_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get tours agency details by ID.
    """
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()

    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )

    return tours_agency


@router.put("/{tours_agency_id}", response_model=ToursAgencyOut)
async def update_tours_agency(
    tours_agency_id: int,
    payload: ToursAgencyAttributes,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update tours agency basic attributes (title, description, contact info).
    """
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()

    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )

    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar esta agencia de tours",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tours_agency, field, value)

    await db.commit()
    await db.refresh(tours_agency)
    return tours_agency


@router.put("/{tours_agency_id}/location", response_model=LocationUpdate)
async def update_tours_agency_location(
    tours_agency_id: int,
    payload: LocationUpdate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update tours agency location from Google Places API data.
    """
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()

    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )

    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar esta agencia de tours",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tours_agency, field, value)

    await db.commit()
    await db.refresh(tours_agency)
    return tours_agency
