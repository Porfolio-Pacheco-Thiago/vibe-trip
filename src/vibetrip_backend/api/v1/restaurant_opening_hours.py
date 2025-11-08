from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.schemas.restaurant_opening_hours import (
    OpeningHoursCreate,
    OpeningHoursOut,
    OpeningHoursUpdate,
)

router = APIRouter()


@router.post(
    "",
    response_model=OpeningHoursOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear horarios de apertura del restaurante",
)
async def create_opening_hours(
    data: OpeningHoursCreate,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create opening hours for a restaurant.
    
    Only the restaurant owner can create opening hours.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == data.establishment_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear horarios para este restaurante",
        )

    # Check if opening hours already exist for this restaurant
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == data.establishment_id
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="Los horarios ya existen para este restaurante. Use PUT para actualizar.",
        )

    # Create opening hours
    opening_hours = RestaurantOpeningHours(
        restaurant_id=data.establishment_id,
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
    
    # Return with establishment_id field for schema compatibility
    return OpeningHoursOut(
        establishment_id=opening_hours.restaurant_id,
        monday_open_hour=opening_hours.monday_open_hour,
        monday_close_hour=opening_hours.monday_close_hour,
        tuesday_open_hour=opening_hours.tuesday_open_hour,
        tuesday_close_hour=opening_hours.tuesday_close_hour,
        wednesday_open_hour=opening_hours.wednesday_open_hour,
        wednesday_close_hour=opening_hours.wednesday_close_hour,
        thursday_open_hour=opening_hours.thursday_open_hour,
        thursday_close_hour=opening_hours.thursday_close_hour,
        friday_open_hour=opening_hours.friday_open_hour,
        friday_close_hour=opening_hours.friday_close_hour,
        saturday_open_hour=opening_hours.saturday_open_hour,
        saturday_close_hour=opening_hours.saturday_close_hour,
        sunday_open_hour=opening_hours.sunday_open_hour,
        sunday_close_hour=opening_hours.sunday_close_hour,
    )


@router.put(
    "/{restaurant_id}",
    response_model=OpeningHoursOut,
    summary="Actualizar horarios de apertura del restaurante",
)
async def update_opening_hours(
    restaurant_id: int,
    data: OpeningHoursUpdate,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update opening hours for a restaurant.
    
    Only the restaurant owner can update opening hours.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar horarios de este restaurante",
        )

    # Check if opening hours exist for this restaurant
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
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
    
    # Return with establishment_id field for schema compatibility
    return OpeningHoursOut(
        establishment_id=opening_hours.restaurant_id,
        monday_open_hour=opening_hours.monday_open_hour,
        monday_close_hour=opening_hours.monday_close_hour,
        tuesday_open_hour=opening_hours.tuesday_open_hour,
        tuesday_close_hour=opening_hours.tuesday_close_hour,
        wednesday_open_hour=opening_hours.wednesday_open_hour,
        wednesday_close_hour=opening_hours.wednesday_close_hour,
        thursday_open_hour=opening_hours.thursday_open_hour,
        thursday_close_hour=opening_hours.thursday_close_hour,
        friday_open_hour=opening_hours.friday_open_hour,
        friday_close_hour=opening_hours.friday_close_hour,
        saturday_open_hour=opening_hours.saturday_open_hour,
        saturday_close_hour=opening_hours.saturday_close_hour,
        sunday_open_hour=opening_hours.sunday_open_hour,
        sunday_close_hour=opening_hours.sunday_close_hour,
    )


@router.get(
    "/{restaurant_id}",
    response_model=OpeningHoursOut,
    summary="Obtener horarios de apertura del restaurante",
)
async def get_opening_hours(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get opening hours for a restaurant.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    # Check if opening hours exist for this restaurant
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    opening_hours = result.scalar_one_or_none()
    if not opening_hours:
        raise HTTPException(status_code=404, detail="Horarios no encontrados")

    # Return with establishment_id field for schema compatibility
    return OpeningHoursOut(
        establishment_id=opening_hours.restaurant_id,
        monday_open_hour=opening_hours.monday_open_hour,
        monday_close_hour=opening_hours.monday_close_hour,
        tuesday_open_hour=opening_hours.tuesday_open_hour,
        tuesday_close_hour=opening_hours.tuesday_close_hour,
        wednesday_open_hour=opening_hours.wednesday_open_hour,
        wednesday_close_hour=opening_hours.wednesday_close_hour,
        thursday_open_hour=opening_hours.thursday_open_hour,
        thursday_close_hour=opening_hours.thursday_close_hour,
        friday_open_hour=opening_hours.friday_open_hour,
        friday_close_hour=opening_hours.friday_close_hour,
        saturday_open_hour=opening_hours.saturday_open_hour,
        saturday_close_hour=opening_hours.saturday_close_hour,
        sunday_open_hour=opening_hours.sunday_open_hour,
        sunday_close_hour=opening_hours.sunday_close_hour,
    )
