from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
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


@router.get("/", response_model=List[RestaurantOut])
async def list_restaurants(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
):
    """
    List restaurants with pagination.
    
    - **skip**: Number of restaurants to skip (default: 0)
    - **limit**: Maximum number of restaurants to return (default: 20, max: 100)
    """
    query = select(Restaurant).offset(skip).limit(limit)
    
    result = await db.execute(query)
    restaurants = result.scalars().all()
    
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
