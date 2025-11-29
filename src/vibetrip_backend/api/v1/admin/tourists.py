"""Admin endpoints for managing tourist-scoped resources.

These endpoints allow admins to perform actions on behalf of tourists
by explicitly providing the tourist_id parameter.
"""

import logging
from datetime import datetime, timedelta, timezone, time as time_type
from decimal import Decimal
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from vibetrip_backend.core.security import get_current_admin
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.admin import Admin
from vibetrip_backend.models.notification import (
    NotificationType,
    RelatedEntityType,
    UserType,
)
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.review_like import ReviewLike
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.gamification_points import GamificationPointsUsed
from vibetrip_backend.schemas.restaurant_resevations import (
    RestaurantReservationBase,
    RestaurantReservationOut,
)
from vibetrip_backend.schemas.tour_reservations import (
    TourReservationBase,
    TourReservationBaseOut,
)
from vibetrip_backend.schemas.review import ReviewCreate, ReviewOut, ReviewUpdate
from vibetrip_backend.core.code_generator import generate_unique_verification_code
from vibetrip_backend.services.notification_service import NotificationService

router = APIRouter()
logger = logging.getLogger(__name__)

# Base price for restaurant reservations
RESTAURANT_RESERVATION_BASE_PRICE = Decimal("1.0")


def get_discount_percentage(points_used: GamificationPointsUsed) -> float:
    """Get discount percentage based on points used."""
    discount_map = {
        GamificationPointsUsed.TIER_1: 0.10,
        GamificationPointsUsed.TIER_2: 0.20,
        GamificationPointsUsed.TIER_3: 0.30,
    }
    return discount_map.get(points_used, 0.0)


async def _validate_tourist_exists(db: AsyncSession, tourist_id: int) -> Tourist:
    """Validate that a tourist exists and return it."""
    result = await db.execute(select(Tourist).where(Tourist.id == tourist_id))
    tourist = result.scalar_one_or_none()
    if not tourist:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Turista con id {tourist_id} no encontrado",
        )
    return tourist


# =====================
# Review Endpoints
# =====================

@router.post(
    "/tourists/{tourist_id}/restaurants/{restaurant_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_restaurant_review(
    tourist_id: int,
    restaurant_id: int,
    payload: ReviewCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a review for a restaurant on behalf of a tourist.
    
    Requires:
    - tourist_id: ID of the tourist to create the review for
    - restaurant_id: ID of the restaurant
    """
    # Import here to avoid circular dependencies
    from vibetrip_backend.api.v1.public.reviews import (
        _review_to_dict,
        _update_restaurant_scores,
        _validate_restaurant_reservation,
    )

    # Validate tourist exists
    tourist = await _validate_tourist_exists(db, tourist_id)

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

    # Validate tour reservation should not be provided for restaurant reviews
    if payload.tour_reservation_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede usar una reserva de tour para una reseña de restaurante",
        )

    # Validate reservation if provided
    reservation = None
    if payload.restaurant_reservation_id:
        reservation = await _validate_restaurant_reservation(
            db, payload.restaurant_reservation_id, tourist_id
        )
        if reservation.restaurant_id != restaurant_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva no corresponde a este restaurante",
            )

    # Create review
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=tourist_id,
        restaurant_id=restaurant_id,
        restaurant_reservation_id=payload.restaurant_reservation_id,
    )

    db.add(review)

    try:
        await db.flush()
        await _update_restaurant_scores(db, restaurant_id, review=review, action="create")

        # Award gamification points if review is linked to a verified reservation
        if reservation and reservation.verificated:
            if tourist.gamification_points is None:
                tourist.gamification_points = 0
            tourist.gamification_points += 100

        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear la reseña. Verifica los datos proporcionados.",
        )

    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(
            selectinload(Review.tourist),
            selectinload(Review.images),
            selectinload(Review.review_likes),
        )
    )
    review = result.scalar_one()

    return ReviewOut(**await _review_to_dict(review, db, tourist_id))


@router.post(
    "/tourists/{tourist_id}/tours/{tour_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_tour_review(
    tourist_id: int,
    tour_id: int,
    payload: ReviewCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a review for a tour on behalf of a tourist.
    
    Requires:
    - tourist_id: ID of the tourist to create the review for
    - tour_id: ID of the tour
    """
    from vibetrip_backend.api.v1.public.reviews import (
        _review_to_dict,
        _update_tour_scores,
        _validate_tour_reservation,
    )

    # Validate tourist exists
    tourist = await _validate_tourist_exists(db, tourist_id)

    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    # Validate restaurant reservation should not be provided for tour reviews
    if payload.restaurant_reservation_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede usar una reserva de restaurante para una reseña de tour",
        )

    # Validate reservation if provided
    reservation = None
    if payload.tour_reservation_id:
        reservation = await _validate_tour_reservation(
            db, payload.tour_reservation_id, tourist_id
        )
        if reservation.tour_id != tour_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva no corresponde a este tour",
            )

    # Create review
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=tourist_id,
        tour_id=tour_id,
        tour_reservation_id=payload.tour_reservation_id,
    )

    db.add(review)

    try:
        await db.flush()
        await _update_tour_scores(db, tour_id, review=review, action="create")

        # Award gamification points if review is linked to a verified reservation
        if reservation and reservation.verificated:
            if tourist.gamification_points is None:
                tourist.gamification_points = 0
            tourist.gamification_points += 100

        await db.commit()
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear la reseña. Verifica los datos proporcionados.",
        )

    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(
            selectinload(Review.tourist),
            selectinload(Review.images),
            selectinload(Review.review_likes),
        )
    )
    review = result.scalar_one()

    return ReviewOut(**await _review_to_dict(review, db, tourist_id))


@router.put(
    "/tourists/{tourist_id}/reviews/{review_id}",
    response_model=ReviewOut,
)
async def admin_update_review(
    tourist_id: int,
    review_id: int,
    payload: ReviewUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a review on behalf of a tourist.
    
    Note: Admin can bypass the 1-day edit restriction.
    """
    from vibetrip_backend.api.v1.public.reviews import (
        _review_to_dict,
        _update_restaurant_scores,
        _update_tour_scores,
    )

    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Get review
    result = await db.execute(
        select(Review)
        .options(selectinload(Review.images))
        .where(Review.id == review_id)
    )
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )

    # Check ownership (admin operates on behalf of tourist)
    if review.tourist_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La reseña no pertenece al turista especificado",
        )

    # Admin can bypass the 1-day edit restriction

    # Update fields
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(review, field, value)

    review.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

    # Update scores
    if review.restaurant_id:
        await _update_restaurant_scores(db, review.restaurant_id)
    if review.tour_id:
        await _update_tour_scores(db, review.tour_id)
    await db.commit()

    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(
            selectinload(Review.tourist),
            selectinload(Review.images),
            selectinload(Review.review_likes),
        )
    )
    review = result.scalar_one()

    return ReviewOut(**await _review_to_dict(review, db, tourist_id))


@router.delete(
    "/tourists/{tourist_id}/reviews/{review_id}",
    status_code=status.HTTP_200_OK,
)
async def admin_delete_review(
    tourist_id: int,
    review_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Delete a review on behalf of a tourist.
    """
    from vibetrip_backend.api.v1.public.reviews import (
        _update_restaurant_scores,
        _update_tour_scores,
    )

    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Get review
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )

    # Check ownership
    if review.tourist_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La reseña no pertenece al turista especificado",
        )

    # Capture establishment IDs before deletion
    restaurant_id = review.restaurant_id
    tour_id = review.tour_id

    # Delete the review
    await db.delete(review)
    await db.flush()

    # Update scores
    if restaurant_id:
        await _update_restaurant_scores(db, restaurant_id, review=None, action="delete")
    if tour_id:
        await _update_tour_scores(db, tour_id, review=None, action="delete")

    await db.commit()

    return {"message": "Reseña eliminada exitosamente"}


# =====================
# Review Like Endpoints
# =====================

@router.post(
    "/tourists/{tourist_id}/reviews/{review_id}/like",
    status_code=status.HTTP_200_OK,
)
async def admin_like_review(
    tourist_id: int,
    review_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Like a review on behalf of a tourist.
    """
    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Check if review exists
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )

    # Check if already liked
    existing_like_result = await db.execute(
        select(ReviewLike).where(
            and_(
                ReviewLike.review_id == review_id,
                ReviewLike.tourist_id == tourist_id,
            )
        )
    )
    existing_like = existing_like_result.scalar_one_or_none()

    if existing_like:
        return {"message": "Ya has dado like a esta reseña", "like_id": existing_like.id}

    # Create like
    like = ReviewLike(
        review_id=review_id,
        tourist_id=tourist_id,
    )
    db.add(like)

    # Update likes count atomically
    await db.execute(
        Review.__table__.update()
        .where(Review.id == review_id)
        .values(likes=Review.likes + 1)
    )

    await db.commit()
    await db.refresh(like)

    return {"message": "Like agregado exitosamente", "like_id": like.id}


@router.delete(
    "/tourists/{tourist_id}/reviews/{review_id}/like",
    status_code=status.HTTP_200_OK,
)
async def admin_unlike_review(
    tourist_id: int,
    review_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Remove like from a review on behalf of a tourist.
    """
    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Check if review exists
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )

    # Find the like
    like_result = await db.execute(
        select(ReviewLike).where(
            and_(
                ReviewLike.review_id == review_id,
                ReviewLike.tourist_id == tourist_id,
            )
        )
    )
    like = like_result.scalar_one_or_none()

    if not like:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No has dado like a esta reseña",
        )

    # Remove like
    await db.delete(like)

    # Update likes count
    await db.execute(
        Review.__table__.update()
        .where(Review.id == review_id)
        .where(Review.likes > 0)
        .values(likes=Review.likes - 1)
    )

    await db.commit()

    return {"message": "Like removido exitosamente"}


# =====================
# Restaurant Reservation Endpoints
# =====================

@router.post(
    "/tourists/{tourist_id}/restaurants/reservations",
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_restaurant_reservation(
    tourist_id: int,
    reservation_in: RestaurantReservationBase,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a restaurant reservation on behalf of a tourist.
    """
    # Validate tourist exists
    tourist = await _validate_tourist_exists(db, tourist_id)

    # Validate that restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == reservation_in.restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    # Get the restaurant's opening hours configuration
    result = await db.execute(
        select(RestaurantOpeningHours).where(
            RestaurantOpeningHours.restaurant_id == reservation_in.restaurant_id
        )
    )
    opening_hours = result.scalar_one_or_none()

    if not opening_hours:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontró configuración de horarios para este restaurante",
        )

    # Convert reservation_time to time object if needed
    if isinstance(reservation_in.reservation_time, str):
        h, m, s = map(int, reservation_in.reservation_time.split(":"))
        reservation_time = time_type(h, m, s)
    else:
        reservation_time = reservation_in.reservation_time

    # Validate that reservation time is on exact hour
    if reservation_time.minute != 0 or reservation_time.second != 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hora de reserva inválida: {reservation_time}. Solo se permiten horas exactas",
        )

    # Determine day of week for the reservation date
    day_of_week = reservation_in.reservation_date.weekday()

    # Map day of week to opening hours fields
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
    open_hour = getattr(opening_hours, open_field)
    close_hour = getattr(opening_hours, close_field)

    if open_hour is None or close_hour is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El restaurante está cerrado el día solicitado",
        )

    # Generate valid time slots for this day
    valid_slots = []
    current_time = datetime.combine(reservation_in.reservation_date, open_hour)
    close_datetime = datetime.combine(reservation_in.reservation_date, close_hour)

    while current_time < close_datetime:
        valid_slots.append(current_time.time())
        current_time += timedelta(hours=opening_hours.duration)

    if reservation_time not in valid_slots:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hora de reserva inválida: {reservation_time}",
        )

    # Get or create the slot entry
    result = await db.execute(
        select(RestaurantSlot).where(
            (RestaurantSlot.restaurant_id == reservation_in.restaurant_id)
            & (RestaurantSlot.slot_date == reservation_in.reservation_date)
            & (RestaurantSlot.start_time == reservation_time)
        )
    )
    slot = result.scalar_one_or_none()

    if slot is None:
        slot = RestaurantSlot(
            restaurant_id=reservation_in.restaurant_id,
            slot_date=reservation_in.reservation_date,
            start_time=reservation_time,
            duration=opening_hours.duration,
            current_capacity=opening_hours.capacity,
        )
        db.add(slot)
        await db.flush()

    if slot.current_capacity < reservation_in.attendees:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No hay suficiente capacidad. Capacidad disponible: {slot.current_capacity}",
        )

    # Update slot capacity
    slot.current_capacity -= reservation_in.attendees

    # Handle gamification points usage
    base_price = RESTAURANT_RESERVATION_BASE_PRICE
    points_to_use = 0
    final_price = base_price

    if reservation_in.gamification_points_used is not None:
        points_to_use = reservation_in.gamification_points_used.value

        tourist_points = tourist.gamification_points or 0
        if tourist_points < points_to_use:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No tienes suficientes puntos de gamificación. Tienes {tourist_points}, necesitas {points_to_use}",
            )

        discount_percentage = get_discount_percentage(reservation_in.gamification_points_used)
        discount_amount = base_price * Decimal(str(discount_percentage))
        final_price = base_price - discount_amount

        if final_price < 0:
            final_price = Decimal("0.0")

        tourist.gamification_points = tourist_points - points_to_use

    # Generate unique verification code
    verification_code = await generate_unique_verification_code(db)

    # Create reservation
    new_reservation = RestaurantReservation(
        restaurant_id=reservation_in.restaurant_id,
        user_id=tourist_id,
        reservation_date=reservation_in.reservation_date,
        reservation_time=reservation_in.reservation_time,
        reservation_duration=opening_hours.duration,
        attendees=reservation_in.attendees,
        first_name=reservation_in.first_name,
        last_name=reservation_in.last_name,
        email=reservation_in.email,
        phone=reservation_in.phone,
        special_requests=reservation_in.special_requests,
        verification_code=verification_code,
        final_price=final_price,
    )

    db.add(new_reservation)
    await db.commit()
    await db.refresh(new_reservation)

    return {
        "message": "Reserva creada exitosamente",
        "reservation_id": new_reservation.id,
        "verification_code": verification_code,
        "total_price": float(final_price),
    }


@router.post(
    "/tourists/{tourist_id}/restaurants/reservations/{reservation_id}/cancel",
    status_code=status.HTTP_200_OK,
)
async def admin_cancel_restaurant_reservation(
    tourist_id: int,
    reservation_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Cancel a restaurant reservation on behalf of a tourist.
    
    Note: Admin can bypass the 24-hour cancellation restriction.
    """
    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Get the reservation
    result = await db.execute(
        select(RestaurantReservation).where(RestaurantReservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()

    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reserva no encontrada",
        )

    # Check ownership
    if reservation.user_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La reserva no pertenece al turista especificado",
        )

    if reservation.status == ReservationStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva ya está cancelada",
        )

    # Admin can bypass 24-hour rule

    # Cancel the reservation
    reservation.status = ReservationStatus.CANCELLED
    reservation.cancelled_at = datetime.now(timezone.utc)

    # Restore slot capacity
    slot_result = await db.execute(
        select(RestaurantSlot).where(
            RestaurantSlot.restaurant_id == reservation.restaurant_id,
            RestaurantSlot.slot_date == reservation.reservation_date,
            RestaurantSlot.start_time == reservation.reservation_time,
            RestaurantSlot.duration == reservation.reservation_duration,
        )
    )
    slot = slot_result.scalar_one_or_none()

    if slot:
        slot.current_capacity += reservation.attendees

    await db.commit()
    await db.refresh(reservation)

    return {
        "message": "Reserva cancelada exitosamente",
        "reservation_id": reservation.id,
        "cancelled_at": reservation.cancelled_at,
    }


# =====================
# Tour Reservation Endpoints
# =====================

@router.post(
    "/tourists/{tourist_id}/tours/reservations",
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_tour_reservation(
    tourist_id: int,
    reservation_in: TourReservationBase,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a tour reservation on behalf of a tourist.
    """
    # Validate tourist exists
    tourist = await _validate_tourist_exists(db, tourist_id)

    # Validate that tour exists
    result = await db.execute(select(Tour).where(Tour.id == reservation_in.tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    # Get the tour's opening hours configuration
    result = await db.execute(
        select(TourOpeningHours).where(TourOpeningHours.tour_id == reservation_in.tour_id)
    )
    opening_hours = result.scalar_one_or_none()

    if not opening_hours:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se encontró configuración de horarios para este tour",
        )

    # Convert reservation_time to time object if needed
    if isinstance(reservation_in.reservation_time, str):
        h, m, s = map(int, reservation_in.reservation_time.split(":"))
        reservation_time = time_type(h, m, s)
    else:
        reservation_time = reservation_in.reservation_time

    # Validate that reservation time is on exact hour
    if reservation_time.minute != 0 or reservation_time.second != 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hora de reserva inválida: {reservation_time}. Solo se permiten horas exactas",
        )

    # Determine day of week for the reservation date
    day_of_week = reservation_in.reservation_date.weekday()

    # Map day of week to opening hours fields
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
    open_hour = getattr(opening_hours, open_field)
    close_hour = getattr(opening_hours, close_field)

    if open_hour is None or close_hour is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El tour está cerrado el día solicitado",
        )

    # Generate valid time slots for this day
    valid_slots = []
    current_time = datetime.combine(reservation_in.reservation_date, open_hour)
    close_datetime = datetime.combine(reservation_in.reservation_date, close_hour)

    while current_time < close_datetime:
        valid_slots.append(current_time.time())
        current_time += timedelta(hours=opening_hours.duration)

    if reservation_time not in valid_slots:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hora de reserva inválida: {reservation_time}",
        )

    # Get or create the slot entry
    result = await db.execute(
        select(TourSlot).where(
            (TourSlot.tour_id == reservation_in.tour_id)
            & (TourSlot.slot_date == reservation_in.reservation_date)
            & (TourSlot.start_time == reservation_time)
        )
    )
    slot = result.scalar_one_or_none()

    if slot is None:
        slot = TourSlot(
            tour_id=reservation_in.tour_id,
            slot_date=reservation_in.reservation_date,
            start_time=reservation_time,
            duration=opening_hours.duration,
            current_capacity=opening_hours.capacity,
        )
        db.add(slot)
        await db.flush()

    if slot.current_capacity < reservation_in.attendees:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No hay suficiente capacidad. Capacidad disponible: {slot.current_capacity}",
        )

    # Update slot capacity
    slot.current_capacity -= reservation_in.attendees

    # Handle gamification points usage
    base_price = tour.price if tour.price else Decimal("0.0")
    points_to_use = 0
    final_price = base_price

    if reservation_in.gamification_points_used is not None:
        points_to_use = reservation_in.gamification_points_used.value

        tourist_points = tourist.gamification_points or 0
        if tourist_points < points_to_use:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No tienes suficientes puntos de gamificación. Tienes {tourist_points}, necesitas {points_to_use}",
            )

        discount_percentage = get_discount_percentage(reservation_in.gamification_points_used)
        discount_amount = base_price * Decimal(str(discount_percentage))
        final_price = base_price - discount_amount

        if final_price < 0:
            final_price = Decimal("0.0")

        tourist.gamification_points = tourist_points - points_to_use

    # Generate unique verification code
    verification_code = await generate_unique_verification_code(db)

    # Create reservation
    new_reservation = TourReservation(
        tour_id=reservation_in.tour_id,
        tourist_id=tourist_id,
        reservation_date=reservation_in.reservation_date,
        reservation_time=reservation_in.reservation_time,
        reservation_duration=opening_hours.duration,
        attendees=reservation_in.attendees,
        first_name=reservation_in.first_name,
        last_name=reservation_in.last_name,
        email=reservation_in.email,
        phone=reservation_in.phone,
        special_requests=reservation_in.special_requests,
        verification_code=verification_code,
        final_price=final_price,
    )

    db.add(new_reservation)
    await db.commit()
    await db.refresh(new_reservation)

    return {
        "message": "Reserva creada exitosamente",
        "reservation_id": new_reservation.id,
        "verification_code": verification_code,
        "total_price": float(final_price),
    }


@router.post(
    "/tourists/{tourist_id}/tours/reservations/{reservation_id}/cancel",
    status_code=status.HTTP_200_OK,
)
async def admin_cancel_tour_reservation(
    tourist_id: int,
    reservation_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Cancel a tour reservation on behalf of a tourist.
    
    Note: Admin can bypass the 24-hour cancellation restriction.
    """
    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Get the reservation
    result = await db.execute(
        select(TourReservation).where(TourReservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()

    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reserva no encontrada",
        )

    # Check ownership
    if reservation.tourist_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La reserva no pertenece al turista especificado",
        )

    if reservation.status == ReservationStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva ya está cancelada",
        )

    # Admin can bypass 24-hour rule

    # Cancel the reservation
    reservation.status = ReservationStatus.CANCELLED
    reservation.cancelled_at = datetime.now(timezone.utc)

    # Restore slot capacity
    slot_result = await db.execute(
        select(TourSlot).where(
            TourSlot.tour_id == reservation.tour_id,
            TourSlot.slot_date == reservation.reservation_date,
            TourSlot.start_time == reservation.reservation_time,
            TourSlot.duration == reservation.reservation_duration,
        )
    )
    slot = slot_result.scalar_one_or_none()

    if slot:
        slot.current_capacity += reservation.attendees

    await db.commit()
    await db.refresh(reservation)

    return {
        "message": "Reserva cancelada exitosamente",
        "reservation_id": reservation.id,
        "cancelled_at": reservation.cancelled_at,
    }


# =====================
# GET Endpoints (Read-only access)
# =====================

@router.get(
    "/tourists/{tourist_id}/reservations",
    status_code=status.HTTP_200_OK,
)
async def admin_get_tourist_reservations(
    tourist_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
    reservation_status: Optional[ReservationStatus] = Query(
        None, description="Filter by reservation status"
    ),
):
    """
    Admin endpoint: Get all reservations for a tourist.
    """
    from vibetrip_backend.schemas.tourist import ReservationOut

    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    list_reservations = []

    # Get restaurant reservations
    restaurant_query = select(RestaurantReservation).where(
        RestaurantReservation.user_id == tourist_id
    )
    if reservation_status:
        restaurant_query = restaurant_query.where(
            RestaurantReservation.status == reservation_status
        )

    restaurant_reservations = await db.execute(restaurant_query)
    for reservation in restaurant_reservations.scalars().all():
        result = await db.execute(
            select(Restaurant).where(Restaurant.id == reservation.restaurant_id)
        )
        restaurant = result.scalar_one_or_none()

        list_reservations.append(
            ReservationOut(
                reservation_id=reservation.id,
                place_name=restaurant.title if restaurant else "Unknown",
                reservation_date=reservation.reservation_date,
                reservation_time=reservation.reservation_time,
                attendees=reservation.attendees,
                restaurant_id=reservation.restaurant_id,
                status=reservation.status,
                cancelled_at=reservation.cancelled_at,
            )
        )

    # Get tour reservations
    tour_query = select(TourReservation).where(TourReservation.tourist_id == tourist_id)
    if reservation_status:
        tour_query = tour_query.where(TourReservation.status == reservation_status)

    tour_reservations = await db.execute(tour_query)
    for reservation in tour_reservations.scalars().all():
        result = await db.execute(select(Tour).where(Tour.id == reservation.tour_id))
        tour = result.scalar_one_or_none()

        list_reservations.append(
            ReservationOut(
                reservation_id=reservation.id,
                place_name=tour.title if tour else "Unknown",
                reservation_date=reservation.reservation_date,
                reservation_time=reservation.reservation_time,
                attendees=reservation.attendees,
                tour_id=reservation.tour_id,
                status=reservation.status,
                cancelled_at=reservation.cancelled_at,
            )
        )

    return list_reservations


@router.get(
    "/tourists/{tourist_id}/reviews",
    status_code=status.HTTP_200_OK,
)
async def admin_get_tourist_reviews(
    tourist_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Get all reviews by a tourist.
    """
    from vibetrip_backend.api.v1.public.reviews import _review_to_dict

    # Validate tourist exists
    await _validate_tourist_exists(db, tourist_id)

    # Get reviews
    result = await db.execute(
        select(Review)
        .where(Review.tourist_id == tourist_id)
        .options(
            selectinload(Review.tourist),
            selectinload(Review.images),
            selectinload(Review.review_likes),
            selectinload(Review.restaurant_reservation),
            selectinload(Review.tour_reservation),
            selectinload(Review.response),
        )
    )
    reviews = result.scalars().all()

    return [ReviewOut(**await _review_to_dict(review, db, tourist_id)) for review in reviews]
