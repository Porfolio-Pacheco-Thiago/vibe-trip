from datetime import date, datetime, time
from typing import List, Optional
import math

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.schemas.activity import ActivityOut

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


async def _check_tour_availability(
    tour_id: int,
    availability_date: date,
    availability_time: Optional[time],
    db: AsyncSession,
) -> bool:
    """
    Check if a tour has availability on the given date (and optionally at a specific time).

    Returns True if the tour has at least one slot with capacity > 0.
    """
    # Get opening hours for the tour
    result = await db.execute(
        select(TourOpeningHours).where(TourOpeningHours.tour_id == tour_id)
    )
    availability = result.scalar_one_or_none()

    if not availability:
        return False

    # Check if the tour is open on this day of week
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

    # Tour is closed on this day
    if open_hour is None or close_hour is None:
        return False

    # If specific time is requested, check only that slot
    if availability_time is not None:
        # Check if the requested time falls within opening hours
        if availability_time < open_hour or availability_time >= close_hour:
            return False

        # Query the specific slot
        result = await db.execute(
            select(TourSlot).where(
                TourSlot.tour_id == tour_id,
                TourSlot.slot_date == availability_date,
                TourSlot.start_time == availability_time,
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
        select(TourSlot).where(
            TourSlot.tour_id == tour_id,
            TourSlot.slot_date == availability_date,
        )
    )
    slots = result.scalars().all()

    # If no slots exist in DB, tour has default capacity (available)
    if not slots:
        return True

    # Check if at least one slot has capacity
    return any(slot.current_capacity > 0 for slot in slots)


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


@router.get("/", response_model=List[ActivityOut])
async def list_activities(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_session),
    search: Optional[str] = Query(None, description="Buscar actividades por nombre (búsqueda parcial)"),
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
    available_on: Optional[date] = Query(None, description="Fecha para filtrar por disponibilidad (formato: YYYY-MM-DD). Solo muestra actividades con cupos disponibles en esta fecha."),
    available_at: Optional[str] = Query(None, description="Hora específica para filtrar disponibilidad (formato: HH:00, ej: 13:00, 14:00). Requiere available_on."),
):
    """
    List all activities (tours and restaurants) with pagination and filters.

    - **skip**: Number of activities to skip (default: 0)
    - **limit**: Maximum number of activities to return (default: 20, max: 100)
    - **search**: Search activities by name (partial match)
    - **min_score/max_score**: Filter by review score range
    - **Bounding box**: min_lat, max_lat, min_lng, max_lng
    - **Radius**: lat, lng, radius (km, default: 5)
    - **available_on**: Filter by availability on a specific date
    - **available_at**: Filter by availability at a specific hour (requires available_on)

    Availability Filtering:
    - When available_on is provided, only activities with available slots on that date are returned
    - When available_at is also provided (format HH:00), only activities with availability at that specific hour are returned
    - Activities without availability configuration are excluded when using availability filters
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

    # Build query for tours
    if has_bbox:
        tours_query = select(Tour).where(
            and_(
                Tour.latitude.between(min_lat, max_lat),
                Tour.longitude.between(min_lng, max_lng)
            )
        )
    elif has_radius:
        tours_query = select(Tour).where(
            and_(
                Tour.latitude.isnot(None),
                Tour.longitude.isnot(None)
            )
        )
    else:
        tours_query = select(Tour)

    # Apply search filter for tours
    if search:
        escaped_search = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        search_pattern = f"%{escaped_search}%"
        tours_query = tours_query.where(Tour.title.ilike(search_pattern, escape="\\"))

    # Apply score filters for tours
    if min_score is not None:
        tours_query = tours_query.where(
            or_(Tour.score >= min_score, Tour.total_score >= min_score)
        )
    if max_score is not None:
        tours_query = tours_query.where(
            or_(Tour.score <= max_score, Tour.total_score <= max_score)
        )

    # Build query for restaurants
    if has_bbox:
        restaurants_query = select(Restaurant).where(
            and_(
                Restaurant.latitude.between(min_lat, max_lat),
                Restaurant.longitude.between(min_lng, max_lng)
            )
        )
    elif has_radius:
        restaurants_query = select(Restaurant).where(
            and_(
                Restaurant.latitude.isnot(None),
                Restaurant.longitude.isnot(None)
            )
        )
    else:
        restaurants_query = select(Restaurant)

    # Apply search filter for restaurants
    if search:
        escaped_search = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        search_pattern = f"%{escaped_search}%"
        restaurants_query = restaurants_query.where(Restaurant.title.ilike(search_pattern, escape="\\"))

    # Apply score filters for restaurants
    if min_score is not None:
        restaurants_query = restaurants_query.where(
            or_(Restaurant.review_score >= min_score, Restaurant.total_score >= min_score)
        )
    if max_score is not None:
        restaurants_query = restaurants_query.where(
            or_(Restaurant.review_score <= max_score, Restaurant.total_score <= max_score)
        )

    # Execute queries
    tours_result = await db.execute(tours_query)
    tours = tours_result.scalars().all()

    restaurants_result = await db.execute(restaurants_query)
    restaurants = restaurants_result.scalars().all()

    # Apply radius filter in Python if needed
    if has_radius:
        tours = [
            t for t in tours
            if haversine_distance(lat, lng, t.latitude, t.longitude) <= radius
        ]
        restaurants = [
            r for r in restaurants
            if haversine_distance(lat, lng, r.latitude, r.longitude) <= radius
        ]

    # Apply availability filter if requested
    if available_on is not None:
        # Filter tours by availability
        available_tours = []
        for tour in tours:
            is_available = await _check_tour_availability(
                tour.id, available_on, availability_time, db
            )
            if is_available:
                available_tours.append(tour)
        tours = available_tours

        # Filter restaurants by availability
        available_restaurants = []
        for restaurant in restaurants:
            is_available = await _check_restaurant_availability(
                restaurant.id, available_on, availability_time, db
            )
            if is_available:
                available_restaurants.append(restaurant)
        restaurants = available_restaurants

    # Convert to unified ActivityOut schema
    activities: List[ActivityOut] = []

    for tour in tours:
        # Use the first non-null score for sorting/display
        score_value = tour.total_score or tour.score
        activities.append(
            ActivityOut(
                id=tour.id,
                type="tour",
                title=tour.title,
                description=tour.description,
                price=tour.price,
                capacity=tour.capacity,
                country=tour.country,
                locality=tour.locality,
                place_id=tour.place_id,
                postal_code=tour.postal_code,
                additional_info=tour.additional_info,
                formatted_address=tour.formatted_address,
                latitude=tour.latitude,
                longitude=tour.longitude,
                score=float(score_value) if score_value is not None else None,
                verified_score=float(tour.verified_score) if tour.verified_score is not None else None,
                total_score=float(tour.total_score) if tour.total_score is not None else None,
                verified_reviews_count=tour.verified_reviews_count,
                unverified_reviews_count=tour.unverified_reviews_count,
            )
        )

    for restaurant in restaurants:
        # Use the first non-null score for sorting/display
        score_value = restaurant.total_score or restaurant.review_score
        activities.append(
            ActivityOut(
                id=restaurant.id,
                type="restaurant",
                title=restaurant.title,
                description=restaurant.description,
                price=None,  # Restaurants don't have a single price
                capacity=restaurant.capacity,
                country=restaurant.country,
                locality=restaurant.locality,
                place_id=restaurant.place_id,
                postal_code=restaurant.postal_code,
                additional_info=restaurant.additional_info,
                formatted_address=restaurant.formatted_address,
                latitude=restaurant.latitude,
                longitude=restaurant.longitude,
                score=score_value,
                verified_score=restaurant.verified_score,
                total_score=restaurant.total_score,
                verified_reviews_count=restaurant.verified_reviews_count,
                unverified_reviews_count=restaurant.unverified_reviews_count,
            )
        )

    # Apply pagination
    activities = activities[skip:skip + limit]

    return activities
