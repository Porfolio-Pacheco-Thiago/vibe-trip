from datetime import datetime, timezone
from typing import List, Optional
import math

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select, and_, false
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.core.storage import (
    delete_pdf_file,
    save_restaurant_pdf_file,
    validate_pdf_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.schemas.restaurant import (
    LocationUpdate,
    RestaurantAttributes,
    RestaurantCreate,
    RestaurantOut,
)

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


@router.get("/", response_model=List[RestaurantOut])
async def list_restaurants(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
    search: Optional[str] = Query(None, description="Buscar restaurantes por nombre (búsqueda parcial)"),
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
    List restaurants with pagination and filters.
    
    - **skip**: Number of restaurants to skip (default: 0)
    - **limit**: Maximum number of restaurants to return (default: 20, max: 100)
    - **search**: Search restaurants by name (partial match)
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
        query = select(Restaurant).where(
            and_(
                Restaurant.latitude.between(min_lat, max_lat),
                Restaurant.longitude.between(min_lng, max_lng)
            )
        )
    elif has_radius:
        # For radius filter, fetch all restaurants with coordinates
        # and filter them in Python using Haversine formula
        query = select(Restaurant).where(
            and_(
                Restaurant.latitude.isnot(None),
                Restaurant.longitude.isnot(None)
            )
        )
    else:
        # No location filter
        query = select(Restaurant)
    
    # Apply search filter if provided
    if search:
        escaped_search = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        search_pattern = f"%{escaped_search}%"
        query = query.where(Restaurant.title.ilike(search_pattern, escape="\\"))
    
    # Apply score filters
    if min_score is not None:
        query = query.where(Restaurant.review_score >= min_score)
    if max_score is not None:
        query = query.where(Restaurant.review_score <= max_score)
    
    # Execute query
    result = await db.execute(query)
    restaurants = result.scalars().all()
    
    # Apply radius filter in Python if needed
    if has_radius:
        restaurants = [
            r for r in restaurants
            if haversine_distance(lat, lng, r.latitude, r.longitude) <= radius
        ]
    
    # Apply pagination after filtering
    total = len(restaurants)
    restaurants = restaurants[skip:skip + limit]
    
    return list(restaurants)


@router.post("/", response_model=RestaurantOut, status_code=status.HTTP_201_CREATED)
async def create_restaurant(
    payload: RestaurantCreate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a new restaurant.
    
    The restaurant will be associated with the authenticated owner.
    """
    if payload.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear un restaurante para otro dueño",
        )

    restaurant = Restaurant(
        owner_id=payload.owner_id,
        description=payload.description,
        title=payload.title,
        capacity=payload.capacity,
        contact_email=payload.contact_email,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        contact_phone=payload.contact_phone,
        social_networks=payload.social_networks,
        website=payload.website,
    )

    db.add(restaurant)
    try:
        await db.commit()
        await db.refresh(restaurant)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear el restaurante",
        )

    return restaurant


@router.get("/owner/{owner_id}", response_model=List[RestaurantOut])
async def get_owner_restaurants(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get all restaurants owned by a specific owner.
    
    Returns a list of all restaurants associated with the given owner ID.
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.owner_id == owner_id)
    )
    restaurants = result.scalars().all()
    
    return list(restaurants)


@router.get("/{restaurant_id}", response_model=RestaurantOut)
async def get_restaurant(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get restaurant details by ID.
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    return restaurant


@router.put("/{restaurant_id}", response_model=RestaurantOut)
async def update_restaurant(
    restaurant_id: int,
    payload: RestaurantAttributes,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update restaurant basic attributes (title, description, capacity, contact info).
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este restaurante",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)

    await db.commit()
    await db.refresh(restaurant)
    return restaurant


@router.put("/{restaurant_id}/location", response_model=LocationUpdate)
async def update_restaurant_location(
    restaurant_id: int,
    payload: LocationUpdate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update restaurant location from Google Places API data.
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este restaurante",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)

    await db.commit()
    await db.refresh(restaurant)
    return restaurant


@router.put("/{restaurant_id}/menu", response_model=RestaurantOut)
async def update_restaurant_menu(
    restaurant_id: int,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
    menu_pdf: UploadFile = File(...),
):
    """
    Upload or update restaurant menu PDF.
    """
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar este restaurante",
        )

    validate_pdf_file(menu_pdf)

    if restaurant.menu_pdf_url:
        try:
            delete_pdf_file(restaurant.menu_pdf_url)
        except:
            pass

    try:
        pdf_url, file_size = await save_restaurant_pdf_file(menu_pdf, restaurant_id)
        restaurant.menu_pdf_url = pdf_url
        restaurant.menu_pdf_filename = menu_pdf.filename or "menu.pdf"
        restaurant.menu_pdf_size = file_size
        restaurant.menu_pdf_uploaded_at = datetime.now(timezone.utc).replace(tzinfo=None)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )

    await db.commit()
    await db.refresh(restaurant)
    return restaurant
