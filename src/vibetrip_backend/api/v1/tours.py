from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.schemas.tour import TourAttributes, TourIn, TourOut

router = APIRouter()


@router.get("/", response_model=List[TourOut])
async def list_tours(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
):
    """
    List tours with pagination.
    
    - **skip**: Number of tours to skip (default: 0)
    - **limit**: Maximum number of tours to return (default: 20, max: 100)
    """
    query = select(Tour).offset(skip).limit(limit)
    
    result = await db.execute(query)
    tours = result.scalars().all()
    
    return list(tours)


@router.post("/", response_model=TourOut, status_code=status.HTTP_201_CREATED)
async def create_tour(
    payload: TourIn,
    agency_id: int,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a new tour.
    
    The tour will be associated with a tours agency owned by the authenticated owner.
    """
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == agency_id)
    )
    agency = result.scalar_one_or_none()

    if not agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )

    if agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear un tour para esta agencia",
        )

    tour = Tour(
        agency_id=agency_id,
        title=payload.title,
        description=payload.description,
        price=payload.price,
        capacity=payload.capacity,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    db.add(tour)
    try:
        await db.commit()
        await db.refresh(tour)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear el tour",
        )

    return tour


@router.get("/agency/{agency_id}", response_model=List[TourOut])
async def get_agency_tours(
    agency_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get all tours for a specific tours agency.
    
    Returns a list of all tours associated with the given agency ID.
    """
    result = await db.execute(
        select(Tour).where(Tour.agency_id == agency_id)
    )
    tours = result.scalars().all()
    
    return list(tours)


@router.get("/{tour_id}", response_model=TourOut)
async def get_tour(
    tour_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get tour details by ID.
    """
    result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    return tour


@router.put("/{tour_id}", response_model=TourOut)
async def update_tour(
    tour_id: int,
    payload: TourAttributes,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update tour attributes.
    """
    result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    agency_result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tour.agency_id)
    )
    agency = agency_result.scalar_one_or_none()

    if not agency or agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este tour",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tour, field, value)

    await db.commit()
    await db.refresh(tour)
    return tour
