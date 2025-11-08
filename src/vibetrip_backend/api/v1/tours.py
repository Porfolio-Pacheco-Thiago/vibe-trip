from typing import List, Optional
import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.schemas.tour import TourAttributes, TourIn, TourOut

router = APIRouter()


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great circle distance between two points on earth in kilometers."""
    lat1_rad, lon1_rad, lat2_rad, lon2_rad = map(math.radians, [lat1, lon1, lat2, lon2])
    
    dlat = lat2_rad - lat1_rad
    dlon = lon2_rad - lon1_rad
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon / 2) ** 2
    c = 2 * math.asin(math.sqrt(a))
    
    r = 6371  # Radius of earth in kilometers
    
    return c * r


@router.get("/", response_model=List[TourOut])
async def list_tours(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
    search: Optional[str] = Query(None, description="Buscar tours por nombre (búsqueda parcial)"),
    min_price: Optional[float] = Query(None, ge=0, description="Precio mínimo"),
    max_price: Optional[float] = Query(None, ge=0, description="Precio máximo"),
    min_score: Optional[float] = Query(None, ge=0, le=5, description="Puntuación mínima"),
    max_score: Optional[float] = Query(None, ge=0, le=5, description="Puntuación máxima"),
    # Bounding box filter parameters
    min_lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud mínima para filtro de bounding box"),
    max_lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud máxima para filtro de bounding box"),
    min_lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud mínima para filtro de bounding box"),
    max_lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud máxima para filtro de bounding box"),
    # Radius filter parameters
    lat: Optional[float] = Query(None, ge=-90, le=90, description="Latitud del centro para filtro de radio"),
    lng: Optional[float] = Query(None, ge=-180, le=180, description="Longitud del centro para filtro de radio"),
    radius: Optional[float] = Query(None, ge=0, description="Radio en kilómetros (por defecto 5)")
):
    """
    List tours with pagination and filters.
    
    - **skip**: Number of tours to skip (default: 0)
    - **limit**: Maximum number of tours to return (default: 20, max: 100)
    - **search**: Search tours by name (partial match)
    - **min_price/max_price**: Filter by price range
    - **min_score/max_score**: Filter by review score range
    - **Bounding box**: min_lat, max_lat, min_lng, max_lng
    - **Radius**: lat, lng, radius (km, default: 5)
    """
    # Check if both location filter types are provided (not allowed)
    has_bbox = any([min_lat is not None, max_lat is not None, min_lng is not None, max_lng is not None])
    has_radius = lat is not None or lng is not None
    
    # Set default radius if not provided but lat/lng are
    if has_radius and radius is None:
        radius = 5
    
    if has_bbox and has_radius:
        raise HTTPException(
            status_code=400,
            detail="No se pueden aplicar ambos filtros de ubicación al mismo tiempo (bounding box y radio)"
        )
    
    # Validate bounding box parameters
    if has_bbox:
        if not all([min_lat is not None, max_lat is not None, min_lng is not None, max_lng is not None]):
            raise HTTPException(
                status_code=400,
                detail="Para usar el filtro de bounding box, debe proporcionar min_lat, max_lat, min_lng y max_lng"
            )
        if min_lat > max_lat:
            raise HTTPException(
                status_code=400,
                detail="min_lat debe ser menor o igual que max_lat"
            )
        if min_lng > max_lng:
            raise HTTPException(
                status_code=400,
                detail="min_lng debe ser menor o igual que max_lng"
            )
    
    # Validate radius filter parameters
    if has_radius:
        if lat is None or lng is None:
            raise HTTPException(
                status_code=400,
                detail="Para usar el filtro de radio, debe proporcionar lat y lng"
            )
    
    # Start building the query
    if has_bbox:
        # Bounding box filter using BETWEEN
        query = select(Tour).where(
            and_(
                Tour.latitude.between(min_lat, max_lat),
                Tour.longitude.between(min_lng, max_lng)
            )
        )
    elif has_radius:
        # For radius filter, fetch all tours with coordinates
        # and filter them in Python using Haversine formula
        query = select(Tour).where(
            and_(
                Tour.latitude.isnot(None),
                Tour.longitude.isnot(None)
            )
        )
    else:
        # No location filter
        query = select(Tour)
    
    # Apply search filter if provided
    if search:
        escaped_search = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        search_pattern = f"%{escaped_search}%"
        query = query.where(Tour.title.ilike(search_pattern, escape="\\"))
    
    # Apply price filters
    if min_price is not None:
        query = query.where(Tour.price >= min_price)
    if max_price is not None:
        query = query.where(Tour.price <= max_price)
    
    # Apply score filters
    if min_score is not None:
        query = query.where(Tour.score >= min_score)
    if max_score is not None:
        query = query.where(Tour.score <= max_score)
    
    # Execute query
    result = await db.execute(query)
    tours = result.scalars().all()
    
    # Apply radius filter in Python if needed
    if has_radius:
        tours = [
            t for t in tours
            if haversine_distance(lat, lng, t.latitude, t.longitude) <= radius
        ]
    
    # Apply pagination after filtering
    total = len(tours)
    tours = tours[skip:skip + limit]
    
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
