from datetime import date, datetime, time, timedelta, timezone
from typing import List, Optional
import math

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select, and_, false, delete, asc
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
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.reservation_status import ReservationStatus

from vibetrip_backend.schemas.restaurant import (
    AvailabilitySlot,
    LocationUpdate,
    RestaurantAttributes,
    RestaurantCreate,
    RestaurantOut,
    WeeklyAvailabilitySlots,
)
from vibetrip_backend.schemas.restaurant_opening_hours import (
    DaySchedule,
    RestaurantAvailabilityCreate,
    RestaurantAvailabilityOut,
    RestaurantAvailabilityUpdate,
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


async def _check_restaurant_availability(
    restaurant_id: int,
    availability_date: date,
    availability_time: Optional[time],
    db: AsyncSession,
) -> bool:
    """
    Check if a restaurant has availability on the given date (and optionally at a specific time).

    Returns True if the restaurant has at least one slot with capacity > 0.
    """
    # Get opening hours for the restaurant
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    availability = result.scalar_one_or_none()

    if not availability:
        return False

    # Check if the restaurant is open on this day of week
    day_of_week = availability_date.weekday()
    day_fields = {
        0: ("monday_open_hour", "monday_close_hour"),
        1: ("tuesday_open_hour", "tuesday_close_hour"),
        2: ("wednesday_open_hour", "wednesday_close_hour"),
        3: ("thursday_open_hour", "thursday_close_hour"),
        4: ("friday_open_hour", "friday_close_hour"),
        5: ("saturday_open_hour", "saturday_close_hour"),
        6: ("sunday_open_hour", "sunday_close_hour"),
    }

    open_field, close_field = day_fields[day_of_week]
    open_hour = getattr(availability, open_field)
    close_hour = getattr(availability, close_field)

    # Restaurant is closed on this day
    if open_hour is None or close_hour is None:
        return False

    # If specific time is requested, check only that slot
    if availability_time is not None:
        # Check if the requested time falls within opening hours
        if availability_time < open_hour or availability_time >= close_hour:
            return False

        # Query the specific slot
        result = await db.execute(
            select(RestaurantSlot).where(
                RestaurantSlot.restaurant_id == restaurant_id,
                RestaurantSlot.slot_date == availability_date,
                RestaurantSlot.start_time == availability_time,
            )
        )
        slot = result.scalar_one_or_none()

        # If slot exists in DB, check its capacity
        # If slot doesn't exist, it means it has default capacity (available)
        if slot:
            return slot.current_capacity > 0
        else:
            # Slot not in DB means default capacity (available)
            return True

    # No specific time requested - check if ANY slot on this date has availability
    result = await db.execute(
        select(RestaurantSlot).where(
            RestaurantSlot.restaurant_id == restaurant_id,
            RestaurantSlot.slot_date == availability_date,
        )
    )
    slots = result.scalars().all()

    # If no slots exist in DB, restaurant has default capacity (available)
    if not slots:
        return True

    # Check if at least one slot has capacity
    return any(slot.current_capacity > 0 for slot in slots)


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
    radius: Optional[float] = Query(None, ge=0, description="Radio en kilómetros (por defecto 5)"),
    # Availability filter parameters
    available_on: Optional[date] = Query(None, description="Fecha para filtrar por disponibilidad (formato: YYYY-MM-DD). Solo muestra restaurantes con cupos disponibles en esta fecha."),
    available_at: Optional[str] = Query(None, description="Hora específica para filtrar disponibilidad (formato: HH:00, ej: 13:00, 14:00). Requiere available_on."),
):
    """
    List restaurants with pagination and filters.

    - **skip**: Number of restaurants to skip (default: 0)
    - **limit**: Maximum number of restaurants to return (default: 20, max: 100)
    - **search**: Search restaurants by name (partial match)
    - **min_score/max_score**: Filter by review score range
    - **Bounding box**: min_lat, max_lat, min_lng, max_lng
    - **Radius**: lat, lng, radius (km, default: 5)
    - **available_on**: Filter by availability on a specific date (YYYY-MM-DD)
    - **available_at**: Filter by availability at a specific hour (HH:00, requires available_on)
    """
    # Validate availability parameters
    if available_at is not None and available_on is None:
        raise HTTPException(
            status_code=400,
            detail="El parámetro 'available_at' requiere que se proporcione 'available_on'"
        )

    # Parse and validate time if provided
    availability_time: Optional[time] = None
    if available_at is not None:
        try:
            # Validate format HH:00 (only whole hours)
            parsed_time = datetime.strptime(available_at, "%H:%M").time()
            if parsed_time.minute != 0:
                raise ValueError("Only whole hours are allowed (minutes must be 00)")
            availability_time = parsed_time
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="El formato de 'available_at' debe ser HH:00 (ej: 13:00, 14:00). Solo se permiten horas enteras."
            )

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

    # Apply availability filter if requested
    if available_on is not None:
        available_restaurants = []
        for restaurant in restaurants:
            is_available = await _check_restaurant_availability(
                restaurant.id, available_on, availability_time, db
            )
            if is_available:
                available_restaurants.append(restaurant)
        restaurants = available_restaurants

    # Apply pagination after filtering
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
    restaurant = Restaurant(
        owner_id=current_owner.id,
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


def _generate_slots_for_day(
    open_hour: time | None,
    close_hour: time | None,
    slot_duration_hours: int,
    slot_capacity: int,
) -> List[str]:
    """Generate time slot strings for a day given opening and closing hours."""
    if open_hour is None or close_hour is None:
        return []
    
    slots: List[str] = []
    # Use a reference date (any Monday) to generate slots
    reference_date = date(2025, 1, 6)  # A Monday
    current_time = datetime.combine(reference_date, open_hour)
    close_datetime = datetime.combine(reference_date, close_hour)
    
    while current_time < close_datetime:
        slot_time = current_time.time()
        time_str = slot_time.strftime("%H:%M:%S")
        slots.append(time_str)
        current_time += timedelta(hours=slot_duration_hours)
    
    return slots


@router.get(
    "/{restaurant_id}/availability/slots",
    summary="Obtener disponibilidad horaria del restaurante",
)
async def get_restaurant_availability_slots(
    restaurant_id: int,
    date: Optional[date] = Query(None, description="Fecha opcional para la cual se desea ver la disponibilidad (formato: YYYY-MM-DD). Si no se proporciona, se devuelven los slots semanales agrupados por día."),
    db: AsyncSession = Depends(get_session),
):
    """
    Get availability time slots for a restaurant.
    
    - If `date` is provided: Returns slots for that specific date with capacity information.
    - If `date` is not provided: Returns weekly slots grouped by day of week (just time strings).
    
    Returns available time slots based on:
    - Restaurant opening hours for each day of week
    - Slot duration configured in availability
    - Slot capacity configured in availability
    - Existing reservations (when reservation system is implemented)
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Get availability configuration for the restaurant
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    availability = result.scalar_one_or_none()
    
    if not availability:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontró configuración de disponibilidad para este restaurante",
        )
    
    slot_duration_hours = availability.duration
    slot_capacity = availability.capacity
    
    # If date is provided, return slots for that specific date
    if date is not None:
        # Determine day of week (0 = Monday, 6 = Sunday)
        day_of_week = date.weekday()
        
        # Map day of week to opening hours fields
        day_fields = {
            0: ("monday_open_hour", "monday_close_hour"),    # Monday
            1: ("tuesday_open_hour", "tuesday_close_hour"),    # Tuesday
            2: ("wednesday_open_hour", "wednesday_close_hour"),  # Wednesday
            3: ("thursday_open_hour", "thursday_close_hour"),  # Thursday
            4: ("friday_open_hour", "friday_close_hour"),     # Friday
            5: ("saturday_open_hour", "saturday_close_hour"),  # Saturday
            6: ("sunday_open_hour", "sunday_close_hour"),      # Sunday
        }
        
        open_field, close_field = day_fields[day_of_week]
        open_hour: Optional[time] = getattr(availability, open_field)
        close_hour: Optional[time] = getattr(availability, close_field)
        
        # Check if restaurant is open on this day
        if open_hour is None or close_hour is None:
            # Restaurant is closed on this day
            return []
        
        # Generate time slots using configured duration
        slots: List[AvailabilitySlot] = []
        current_time = datetime.combine(date, open_hour)
        close_datetime = datetime.combine(date, close_hour)
        
        # Query existing slot entries for this date to get current capacity
        result = await db.execute(
            select(RestaurantSlot).where(
                RestaurantSlot.restaurant_id == restaurant_id,
                RestaurantSlot.slot_date == date,
            )
        )
        existing_slots = {slot.start_time: slot.current_capacity for slot in result.scalars().all()}
        
        # Generate slots until we reach or exceed closing time
        while current_time < close_datetime:
            slot_time = current_time.time()
            # Format time as HH:MM:SS
            time_str = slot_time.strftime("%H:%M:%S")
            
            # Calculate available capacity
            # If slot entry exists in DB, use its current_capacity
            # Otherwise, use max capacity from availability config
            if slot_time in existing_slots:
                if(existing_slots[slot_time] < 0):
                    available_capacity = 0
                else:
                    available_capacity = existing_slots[slot_time]
            else:
                available_capacity = slot_capacity
            
            slots.append(
                AvailabilitySlot(
                    start_time=time_str,
                    capacity=available_capacity,
                )
            )
            
            # Move to next slot (using configured duration)
            current_time += timedelta(hours=slot_duration_hours)
        
        return slots
    
    # If date is not provided, return weekly slots grouped by day
    return WeeklyAvailabilitySlots(
        monday=_generate_slots_for_day(
            availability.monday_open_hour, availability.monday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        tuesday=_generate_slots_for_day(
            availability.tuesday_open_hour, availability.tuesday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        wednesday=_generate_slots_for_day(
            availability.wednesday_open_hour, availability.wednesday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        thursday=_generate_slots_for_day(
            availability.thursday_open_hour, availability.thursday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        friday=_generate_slots_for_day(
            availability.friday_open_hour, availability.friday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        saturday=_generate_slots_for_day(
            availability.saturday_open_hour, availability.saturday_close_hour,
            slot_duration_hours, slot_capacity
        ),
        sunday=_generate_slots_for_day(
            availability.sunday_open_hour, availability.sunday_close_hour,
            slot_duration_hours, slot_capacity
        ),
    )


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


def _day_schedule_to_time_fields(day_schedule: DaySchedule | None) -> tuple[time | None, time | None]:
    """Convert DaySchedule (integer hours) to (open_hour, close_hour) time tuple."""
    if day_schedule is None:
        return (None, None)
    # Convert integer hours (0-23) to time objects with minutes=0, seconds=0
    open_time = time(hour=day_schedule.opening_hour, minute=0, second=0)
    close_time = time(hour=day_schedule.closing_hour, minute=0, second=0)
    return (open_time, close_time)


def _time_fields_to_day_schedule(open_hour: time | None, close_hour: time | None) -> DaySchedule | None:
    """Convert (open_hour, close_hour) time tuple to DaySchedule (integer hours)."""
    if open_hour is None or close_hour is None:
        return None
    # Extract hour from time objects (round to whole hour)
    return DaySchedule(opening_hour=open_hour.hour, closing_hour=close_hour.hour)


@router.post(
    "/{restaurant_id}/availability",
    response_model=RestaurantAvailabilityOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear disponibilidad del restaurante",
)
async def create_restaurant_availability(
    restaurant_id: int,
    payload: RestaurantAvailabilityCreate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create availability configuration for a restaurant.
    
    Only the restaurant owner can create availability.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para crear disponibilidad para este restaurante",
        )
    
    # Check if availability already exists
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La disponibilidad ya existe para este restaurante. Use PUT para actualizar.",
        )
    
    # Convert DaySchedule objects to time fields
    monday_open, monday_close = _day_schedule_to_time_fields(payload.monday)
    tuesday_open, tuesday_close = _day_schedule_to_time_fields(payload.tuesday)
    wednesday_open, wednesday_close = _day_schedule_to_time_fields(payload.wednesday)
    thursday_open, thursday_close = _day_schedule_to_time_fields(payload.thursday)
    friday_open, friday_close = _day_schedule_to_time_fields(payload.friday)
    saturday_open, saturday_close = _day_schedule_to_time_fields(payload.saturday)
    sunday_open, sunday_close = _day_schedule_to_time_fields(payload.sunday)
    
    # Create availability
    availability = RestaurantOpeningHours(
        restaurant_id=restaurant_id,
        capacity=payload.capacity,
        duration=payload.duration,
        monday_open_hour=monday_open,
        monday_close_hour=monday_close,
        tuesday_open_hour=tuesday_open,
        tuesday_close_hour=tuesday_close,
        wednesday_open_hour=wednesday_open,
        wednesday_close_hour=wednesday_close,
        thursday_open_hour=thursday_open,
        thursday_close_hour=thursday_close,
        friday_open_hour=friday_open,
        friday_close_hour=friday_close,
        saturday_open_hour=saturday_open,
        saturday_close_hour=saturday_close,
        sunday_open_hour=sunday_open,
        sunday_close_hour=sunday_close,
    )
    
    db.add(availability)
    await db.commit()
    await db.refresh(availability)
    
     # 5️⃣ Generar automáticamente RestaurantSlots para los próximos 30 días
    today = date.today()
    end_date = today + timedelta(days=7)  # Generar 2 semanas de slots
    duration = timedelta(hours=availability.duration)

    weekday_open_close = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    for day_offset in range((end_date - today).days + 1):
        current_date = today + timedelta(days=day_offset)
        weekday = current_date.weekday()
        open_hour, close_hour = weekday_open_close.get(weekday, (None, None))
        if not open_hour or not close_hour:
            continue

        current_time = datetime.combine(current_date, open_hour)
        close_time = datetime.combine(current_date, close_hour)

        while current_time + duration <= close_time:
            slot = RestaurantSlot(
                restaurant_id=restaurant_id,
                slot_date=current_date,
                start_time=current_time.time(),
                current_capacity=availability.capacity,
                duration=availability.duration,
            )
            db.add(slot)
            current_time += duration

    await db.commit()
    # Convert back to response format
    return RestaurantAvailabilityOut(
        restaurant_id=availability.restaurant_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )


@router.put(
    "/{restaurant_id}/availability",
    response_model=RestaurantAvailabilityOut,
    summary="Actualizar disponibilidad del restaurante",
)
async def update_restaurant_availability(
    restaurant_id: int,
    payload: RestaurantAvailabilityUpdate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Update availability configuration for a restaurant.
    
    Only the restaurant owner can update availability.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para actualizar disponibilidad de este restaurante",
        )
    
    # Check if availability exists
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    availability = result.scalar_one_or_none()
    
    if not availability:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Disponibilidad no encontrada. Use POST para crearla.",
        )
    
    # Update fields
    availability.capacity = payload.capacity
    availability.duration = payload.duration
    
    # Convert DaySchedule objects to time fields (None values will close that day)

    availability.monday_open_hour, availability.monday_close_hour = _day_schedule_to_time_fields(payload.monday)
    availability.tuesday_open_hour, availability.tuesday_close_hour = _day_schedule_to_time_fields(payload.tuesday)
    availability.wednesday_open_hour, availability.wednesday_close_hour = _day_schedule_to_time_fields(payload.wednesday)
    availability.thursday_open_hour, availability.thursday_close_hour = _day_schedule_to_time_fields(payload.thursday)
    availability.friday_open_hour, availability.friday_close_hour = _day_schedule_to_time_fields(payload.friday)        
    availability.saturday_open_hour, availability.saturday_close_hour = _day_schedule_to_time_fields(payload.saturday)
    availability.sunday_open_hour, availability.sunday_close_hour = _day_schedule_to_time_fields(payload.sunday)
    
    await db.commit()
    await db.refresh(availability)
    
    await db.execute(
        delete(RestaurantSlot).where(RestaurantSlot.restaurant_id == restaurant_id, RestaurantSlot.slot_date >= date.today())
    )
    await db.commit()

    # 6️⃣ Regenerar nuevos slots
    days_to_generate = 7
    duration_hours = payload.duration
    weekday_fields = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    today = date.today()
    for i in range(days_to_generate):
        current_date = today + timedelta(days=i)
        weekday = current_date.weekday()
        open_hour, close_hour = weekday_fields[weekday]

        if open_hour and close_hour:
            current_time = datetime.combine(current_date, open_hour)
            end_time = datetime.combine(current_date, close_hour)
            while current_time < end_time:
                db.add(RestaurantSlot(
                    restaurant_id=restaurant_id,
                    slot_date=current_date,
                    start_time=current_time.time(),
                    current_capacity=payload.capacity,
                    duration = payload.duration
                ))
                current_time += timedelta(hours=duration_hours)

    result = await db.execute(
            select(RestaurantReservation)
            .where(
                RestaurantReservation.restaurant_id == restaurant_id,
                RestaurantReservation.status == ReservationStatus.CONFIRMED
            )
            .order_by(
                asc(RestaurantReservation.reservation_date),
                asc(RestaurantReservation.reservation_time)
            )
        )
    reservations = result.scalars().all()


    for reservation in reservations:
        if reservation.reservation_duration != availability.duration:
            continue

        slotsBase = await db.execute(
            select(RestaurantSlot)
            .where(RestaurantSlot.slot_date == reservation.reservation_date)
        )
        slots = slotsBase.scalars().all()
        for slot in slots:
            if(slot.start_time >= reservation.reservation_time):
                slot.current_capacity -= reservation.attendees
                break
            

    await db.commit()
    # Convert back to response format
    return RestaurantAvailabilityOut(
        restaurant_id=availability.restaurant_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )


@router.get(
    "/{restaurant_id}/availability",
    response_model=RestaurantAvailabilityOut,
    summary="Obtener disponibilidad del restaurante",
)
async def get_restaurant_availability(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get availability configuration for a restaurant.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Get availability
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == restaurant_id
        )
    )
    availability = result.scalar_one_or_none()
    
    if not availability:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Disponibilidad no encontrada para este restaurante",
        )
    
    # Convert to response format
    return RestaurantAvailabilityOut(
        restaurant_id=availability.restaurant_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )
