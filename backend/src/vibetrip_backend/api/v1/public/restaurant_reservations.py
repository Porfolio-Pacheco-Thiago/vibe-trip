import logging
from typing import List
from datetime import date, datetime, timedelta, timezone
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, asc
from sqlalchemy.orm import selectinload
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.notification import NotificationType, RelatedEntityType, UserType
from vibetrip_backend.schemas.restaurant_resevations import (
    RestaurantReservationBase,
    RestaurantReservationOut,
    RestaurantReservationVerify,
)
from vibetrip_backend.core.security import get_current_tourist, get_current_owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.core.code_generator import generate_unique_verification_code
from vibetrip_backend.core.mailer import (
    send_email,
    create_reservation_email_html,
    create_cancellation_email_html,
)
from vibetrip_backend.models.gamification_points import GamificationPointsUsed
from vibetrip_backend.services.notification_service import NotificationService
from decimal import Decimal

logger = logging.getLogger(__name__)

router = APIRouter()


def get_discount_percentage(points_used: GamificationPointsUsed) -> float:
    """Get discount percentage based on points used."""
    discount_map = {
        GamificationPointsUsed.TIER_1: 0.10,  # 10% discount
        GamificationPointsUsed.TIER_2: 0.20,  # 20% discount
        GamificationPointsUsed.TIER_3: 0.30,  # 30% discount
    }
    return discount_map.get(points_used, 0.0)


@router.get(
    "/reservations/{restaurant_id}",
    response_model=List[RestaurantReservationOut],
    status_code=status.HTTP_200_OK,
)
async def get_restaurant_reservations(
    restaurant_id: int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Get confirmed (active) reservations for a restaurant.

    Only returns reservations with status='confirmed'.
    For cancelled reservations, use the /reservations/{restaurant_id}/cancelled endpoint.
    """
    try:
        result = await db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Restaurante no encontrado",
            )
        if restaurant.owner_id != owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este restaurante",
            )
        reservations = await db.execute(
            select(RestaurantReservation)
            .options(selectinload(RestaurantReservation.review))
            .options(selectinload(RestaurantReservation.user))
            .where(
                RestaurantReservation.restaurant_id == restaurant_id,
                RestaurantReservation.status == ReservationStatus.CONFIRMED,
            )
            .order_by(
                asc(RestaurantReservation.reservation_date),
                asc(RestaurantReservation.reservation_time),
            )
        )

        list_reservations = reservations.scalars().all()
        if not list_reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas confirmadas para este restaurante",
            )

        # Return reservations directly using the model
        return [
            RestaurantReservationOut.model_validate(reservation)
            for reservation in list_reservations
        ]

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error retrieving reservation: {str(e)}"
        )


@router.get(
    "/reservations/{restaurant_id}/cancelled",
    response_model=List[RestaurantReservationOut],
    status_code=status.HTTP_200_OK,
)
async def get_cancelled_restaurant_reservations(
    restaurant_id: int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Get cancelled reservations for a restaurant.

    Only returns reservations with status='cancelled'.
    """
    try:
        result = await db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Restaurante no encontrado",
            )
        if restaurant.owner_id != owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este restaurante",
            )
        reservations = await db.execute(
            select(RestaurantReservation)
            .options(selectinload(RestaurantReservation.review))
            .options(selectinload(RestaurantReservation.user))
            .where(
                RestaurantReservation.restaurant_id == restaurant_id,
                RestaurantReservation.status == ReservationStatus.CANCELLED,
            )
            .order_by(asc(RestaurantReservation.cancelled_at))
        )

        list_reservations = reservations.scalars().all()
        if not list_reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas canceladas para este restaurante",
            )

        # Return reservations directly using the model
        return [
            RestaurantReservationOut.model_validate(reservation)
            for reservation in list_reservations
        ]

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error retrieving cancelled reservations: {str(e)}"
        )


@router.post("/reservations", status_code=status.HTTP_201_CREATED)
async def create_restaurant_reservation(
    reservation_in: RestaurantReservationBase,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    try:
        from datetime import time as time_type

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

        # Validate that reservation time is on exact hour (minutes and seconds must be 00)
        if reservation_time.minute != 0 or reservation_time.second != 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Hora de reserva inválida: {reservation_time}. Solo se permiten horas exactas (ej: 14:00, 16:00)",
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

        # Check if restaurant is open on this day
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

        # Validate that the requested time is a valid slot
        if reservation_time not in valid_slots:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Hora de reserva inválida: {reservation_time}. Los horarios disponibles son: {', '.join(str(s) for s in valid_slots)}",
            )

        # Get or create the slot entry in the database
        result = await db.execute(
            select(RestaurantSlot).where(
                (RestaurantSlot.restaurant_id == reservation_in.restaurant_id)
                & (RestaurantSlot.slot_date == reservation_in.reservation_date)
                & (RestaurantSlot.start_time == reservation_time)
            )
        )
        slot = result.scalar_one_or_none()

        # If slot doesn't exist, create it with max capacity
        if slot is None:
            slot = RestaurantSlot(
                restaurant_id=reservation_in.restaurant_id,
                slot_date=reservation_in.reservation_date,
                start_time=reservation_time,
                duration=opening_hours.duration,
                current_capacity=opening_hours.capacity,
            )
            db.add(slot)
            await db.flush()  # Flush to get the slot ID without committing

        # Check if there's enough capacity
        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"No hay suficiente capacidad. Capacidad disponible: {slot.current_capacity}, solicitada: {reservation_in.attendees}",
            )

        # Update slot capacity
        slot.current_capacity -= reservation_in.attendees

        # Handle gamification points usage and calculate final price
        base_price = Decimal("1.0")  # Restaurant reservations cost 1 dollar
        points_to_use = 0
        final_price = base_price
        
        if reservation_in.gamification_points_used is not None:
            # Get tourist from current session to ensure we have latest points
            result = await db.execute(
                select(Tourist).where(Tourist.id == current_tourist.id)
            )
            tourist = result.scalar_one()
            
            points_to_use = reservation_in.gamification_points_used.value
            
            # Check if tourist has enough points (handle None as 0)
            tourist_points = tourist.gamification_points or 0
            if tourist_points < points_to_use:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"No tienes suficientes puntos de gamificación. Tienes {tourist_points}, necesitas {points_to_use}",
                )
            
            # Calculate discount and final price
            discount_percentage = get_discount_percentage(reservation_in.gamification_points_used)
            discount_amount = base_price * Decimal(str(discount_percentage))
            final_price = base_price - discount_amount
            
            # Ensure final price is not negative
            if final_price < 0:
                final_price = Decimal("0.0")
            
            # Deduct points from tourist
            tourist.gamification_points = tourist_points - points_to_use

        # Generate unique verification code
        verification_code = await generate_unique_verification_code(db)

        # Create reservation
        new_reservation = RestaurantReservation(
            restaurant_id=reservation_in.restaurant_id,
            user_id=current_tourist.id,
            reservation_date=reservation_in.reservation_date,
            reservation_time=reservation_in.reservation_time,
            reservation_duration=opening_hours.duration,
            attendees=reservation_in.attendees,
            # Booking information
            first_name=reservation_in.first_name,
            last_name=reservation_in.last_name,
            email=reservation_in.email,
            phone=reservation_in.phone,
            special_requests=reservation_in.special_requests,
            # Verification code
            verification_code=verification_code,
            # Final price after discount
            final_price=final_price,
        )

        db.add(new_reservation)
        await db.commit()
        await db.refresh(new_reservation)

        # Send confirmation email with verification code
        # Email failures don't fail the reservation
        try:
            html_body = create_reservation_email_html(
                first_name=reservation_in.first_name,
                last_name=reservation_in.last_name,
                verification_code=verification_code,
                reservation_type="restaurant",
                establishment_name=restaurant.title,
                reservation_date=reservation_in.reservation_date,
                reservation_time=reservation_in.reservation_time,
                attendees=reservation_in.attendees,
                special_requests=reservation_in.special_requests,
                to_email=reservation_in.email,
            )
            print(
                f"[EMAIL] Attempting to send confirmation email to {reservation_in.email}"
            )
            await send_email(
                to_email=reservation_in.email,
                subject="Confirmación de Reserva - VibeTrip",
                body="Tu reserva ha sido confirmada.",
                html=html_body,
            )
            print(f"✓ Confirmation email sent successfully to {reservation_in.email}")
        except HTTPException as e:
            # HTTPException from send_email (SMTP errors)
            print(f"✗ Failed to send confirmation email to {reservation_in.email}")
            print(f"  HTTPException status: {e.status_code}")
            print(f"  Error detail: {e.detail}")
            import traceback

            traceback.print_exc()
        except Exception as e:
            # Log any other errors but don't fail the reservation
            print(f"✗ Failed to send confirmation email to {reservation_in.email}")
            print(f"  Error type: {type(e).__name__}")
            print(f"  Error message: {str(e)}")
            import traceback

            traceback.print_exc()

        # Create notifications after successful reservation commit
        # Notification for tourist: reservation created
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=current_tourist.id,
                user_type=UserType.TOURIST,
                notification_type=NotificationType.BOOKING_CREATED,
                title="Reserva creada",
                message=f"Tu reserva en {restaurant.title} ha sido creada exitosamente",
                related_entity_id=new_reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created booking notification for tourist {current_tourist.id}")
        except Exception as e:
            logger.warning(f"Failed to create tourist notification for reservation: {e}")

        # Notification for owner: new reservation received
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=restaurant.owner_id,
                user_type=UserType.ESTABLISHMENT_OWNER,
                notification_type=NotificationType.BOOKING_CREATED,
                title="Nueva reserva",
                message=f"Has recibido una nueva reserva en {restaurant.title}",
                related_entity_id=new_reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created booking notification for owner {restaurant.owner_id}")
        except Exception as e:
            logger.warning(f"Failed to create owner notification for reservation: {e}")

        # Check if slot is now full and notify owner
        if slot.current_capacity == 0:
            try:
                notification_service = NotificationService(db)
                await notification_service.create_notification(
                    user_id=restaurant.owner_id,
                    user_type=UserType.ESTABLISHMENT_OWNER,
                    notification_type=NotificationType.SLOT_FULL,
                    title="Slot lleno",
                    message=f"El slot de {reservation_in.reservation_time} del {reservation_in.reservation_date} en {restaurant.title} está lleno",
                    related_entity_id=slot.id,
                    related_entity_type=RelatedEntityType.BOOKING,
                )
                await db.commit()
                logger.info(f"Created slot full notification for owner {restaurant.owner_id}")
            except Exception as e:
                logger.warning(f"Failed to create slot full notification: {e}")

        return {
            "message": "Reserva creada exitosamente",
            "reservation_id": new_reservation.id,
            "verification_code": verification_code,
            "total_price": float(final_price),
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error creating reservation: {str(e)}"
        )


@router.post("/reservations/{reservation_id}/cancel", status_code=status.HTTP_200_OK)
async def cancel_restaurant_reservation(
    reservation_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Cancel a restaurant reservation.

    Rules:
    - Only the tourist who made the reservation can cancel it
    - Reservation must be at least 24 hours in the future
    - Reservation must be in 'confirmed' status
    - Once cancelled, a reservation cannot be reactivated
    """
    try:
        # Get the reservation
        result = await db.execute(
            select(RestaurantReservation).where(
                RestaurantReservation.id == reservation_id
            )
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Reserva no encontrada"
            )

        # Check authorization - only the tourist who made the reservation can cancel
        if reservation.user_id != current_tourist.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para cancelar esta reserva",
            )

        # Check if already cancelled
        if reservation.status == ReservationStatus.CANCELLED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva ya está cancelada",
            )

        # Check 24-hour rule (simple date comparison)
        today = date.today()
        min_cancellation_date = today + timedelta(days=1)

        if reservation.reservation_date <= min_cancellation_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No se puede cancelar una reserva con menos de 24 horas de anticipación",
            )

        # Get restaurant information for email
        restaurant_result = await db.execute(
            select(Restaurant).where(Restaurant.id == reservation.restaurant_id)
        )
        restaurant = restaurant_result.scalar_one_or_none()

        # Cancel the reservation
        reservation.status = ReservationStatus.CANCELLED
        reservation.cancelled_at = datetime.now(timezone.utc)

        # Restore slot capacity only if slot exists and matches reservation duration
        # (availability might have changed since reservation was made)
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

        # Send cancellation email in background (non-blocking)
        async def send_cancellation_email_background():
            try:
                html_body = create_cancellation_email_html(
                    first_name=reservation.first_name,
                    last_name=reservation.last_name,
                    verification_code=reservation.verification_code,
                    reservation_type="restaurante",
                    establishment_name=restaurant.title
                    if restaurant
                    else "Restaurante",
                    reservation_date=reservation.reservation_date,
                    reservation_time=reservation.reservation_time,
                    attendees=reservation.attendees,
                    cancelled_by="user",
                    to_email=reservation.email,
                )
                print(
                    f"[EMAIL] Attempting to send cancellation email to {reservation.email}"
                )
                await send_email(
                    to_email=reservation.email,
                    subject="Cancelación de Reserva - VibeTrip",
                    body="Tu reserva ha sido cancelada.",
                    html=html_body,
                )
                print(f"✓ Cancellation email sent successfully to {reservation.email}")
            except Exception as e:
                print(f"✗ Failed to send cancellation email to {reservation.email}")
                print(f"  Error type: {type(e).__name__}")
                print(f"  Error message: {str(e)}")
                import traceback

                traceback.print_exc()

        # Create background task
        asyncio.create_task(send_cancellation_email_background())

        # Create notification for owner about cancellation by tourist
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=restaurant.owner_id,
                user_type=UserType.ESTABLISHMENT_OWNER,
                notification_type=NotificationType.BOOKING_CANCELLED,
                title="Reserva cancelada",
                message=f"Una reserva en {restaurant.title} ha sido cancelada por el turista",
                related_entity_id=reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created cancellation notification for owner {restaurant.owner_id}")
        except Exception as e:
            logger.warning(f"Failed to create owner cancellation notification: {e}")

        return {
            "message": "Reserva cancelada exitosamente",
            "reservation_id": reservation.id,
            "cancelled_at": reservation.cancelled_at,
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al cancelar reserva: {str(e)}"
        )


@router.post(
    "/reservations/{restaurant_id}/{reservation_id}/cancel",
    status_code=status.HTTP_200_OK,
)
async def cancel_restaurant_reservation_by_owner(
    restaurant_id: int,
    reservation_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Cancel a restaurant reservation (owner perspective).

    Rules:
    - Only the owner of the restaurant can cancel
    - No 24-hour restriction (owners can cancel anytime)
    - Reservation must be in 'confirmed' status
    - Once cancelled, a reservation cannot be reactivated
    - Slot capacity is restored when reservation is cancelled
    """
    try:
        # Get the restaurant and verify it exists
        result = await db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()

        if not restaurant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Restaurante no encontrado",
            )

        # Verify owner owns the restaurant
        if restaurant.owner_id != current_owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para cancelar reservas de este restaurante",
            )

        # Get the reservation
        result = await db.execute(
            select(RestaurantReservation).where(
                RestaurantReservation.id == reservation_id,
                RestaurantReservation.restaurant_id == restaurant_id,
            )
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Reserva no encontrada"
            )

        # Check if already cancelled
        if reservation.status == ReservationStatus.CANCELLED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva ya está cancelada",
            )

        # Cancel the reservation (no 24-hour rule for owners)
        reservation.status = ReservationStatus.CANCELLED
        reservation.cancelled_at = datetime.now(timezone.utc)

        # Restore slot capacity only if slot exists and matches reservation duration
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

        # Send cancellation email in background (non-blocking)
        async def send_cancellation_email_background():
            try:
                html_body = create_cancellation_email_html(
                    first_name=reservation.first_name,
                    last_name=reservation.last_name,
                    verification_code=reservation.verification_code,
                    reservation_type="restaurante",
                    establishment_name=restaurant.title
                    if restaurant
                    else "Restaurante",
                    reservation_date=reservation.reservation_date,
                    reservation_time=reservation.reservation_time,
                    attendees=reservation.attendees,
                    cancelled_by="owner",
                    to_email=reservation.email,
                )
                print(
                    f"[EMAIL] Attempting to send cancellation email to {reservation.email}"
                )
                await send_email(
                    to_email=reservation.email,
                    subject="Cancelación de Reserva - VibeTrip",
                    body="Tu reserva ha sido cancelada por el establecimiento.",
                    html=html_body,
                )
                print(f"✓ Cancellation email sent successfully to {reservation.email}")
            except Exception as e:
                print(f"✗ Failed to send cancellation email to {reservation.email}")
                print(f"  Error type: {type(e).__name__}")
                print(f"  Error message: {str(e)}")
                import traceback

                traceback.print_exc()

        # Create background task
        asyncio.create_task(send_cancellation_email_background())

        # Create notification for tourist about cancellation by owner
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=reservation.user_id,
                user_type=UserType.TOURIST,
                notification_type=NotificationType.BOOKING_CANCELLED,
                title="Reserva cancelada",
                message=f"Tu reserva en {restaurant.title} ha sido cancelada por el establecimiento",
                related_entity_id=reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created cancellation notification for tourist {reservation.user_id}")
        except Exception as e:
            logger.warning(f"Failed to create tourist cancellation notification: {e}")

        return {
            "message": "Reserva cancelada exitosamente",
            "reservation_id": reservation.id,
            "cancelled_at": reservation.cancelled_at,
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al cancelar reserva: {str(e)}"
        )


@router.get(
    "/{restaurant_id}/reservations/me",
    response_model=List[RestaurantReservationOut],
    status_code=status.HTTP_200_OK,
)
async def get_my_restaurant_reservations(
    restaurant_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Get the current tourist's reservations for a specific restaurant.

    This endpoint allows tourists to view their own reservations for a restaurant,
    which is useful when they want to create a review and need to select which
    reservation corresponds to their experience.

    Returns only confirmed reservations ordered by date and time.
    """
    try:
        # Verify that restaurant exists
        result = await db.execute(
            select(Restaurant).where(Restaurant.id == restaurant_id)
        )
        restaurant = result.scalar_one_or_none()
        if not restaurant:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Restaurante no encontrado",
            )

        # Get tourist's reservations for this restaurant
        reservations = await db.execute(
            select(RestaurantReservation)
            .options(selectinload(RestaurantReservation.review))
            .options(selectinload(RestaurantReservation.user))
            .where(
                RestaurantReservation.restaurant_id == restaurant_id,
                RestaurantReservation.user_id == current_tourist.id,
                RestaurantReservation.status == ReservationStatus.CONFIRMED,
            )
            .order_by(
                asc(RestaurantReservation.reservation_date),
                asc(RestaurantReservation.reservation_time),
            )
        )

        list_reservations = reservations.scalars().all()

        # Query review_id for each reservation fresh from the database
        # Get all reservation IDs first
        reservation_ids = [reservation.id for reservation in list_reservations]
        
        # Query all review_ids in a single query for efficiency
        review_id_map = {}
        if reservation_ids:
            reviews_result = await db.execute(
                select(Review.id, Review.restaurant_reservation_id)
                .where(Review.restaurant_reservation_id.in_(reservation_ids))
            )
            reviews = reviews_result.all()
            # Create a map: reservation_id -> review_id
            review_id_map = {review.restaurant_reservation_id: review.id for review in reviews}
        
        # Build response with review_id queried fresh from database
        result_list = []
        for reservation in list_reservations:
            # Get review_id from the map (searched fresh from DB on each GET)
            review_id = review_id_map.get(reservation.id)
            
            # Create the output object with explicit review_id
            reservation_dict = {
                "id": reservation.id,
                "user_id": reservation.user_id,
                "first_name": reservation.first_name,
                "last_name": reservation.last_name,
                "email": reservation.email,
                "phone": reservation.phone,
                "restaurant_id": reservation.restaurant_id,
                "reservation_date": reservation.reservation_date,
                "reservation_time": reservation.reservation_time,
                "reservation_duration": reservation.reservation_duration,
                "attendees": reservation.attendees,
                "special_requests": reservation.special_requests,
                "review_id": review_id,
                "status": reservation.status,
                "cancelled_at": reservation.cancelled_at,
                "verificated": reservation.verificated,
            }
            result_list.append(RestaurantReservationOut(**reservation_dict))

        # Return empty list if no reservations found (not an error - tourist just hasn't made any)
        return result_list

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al obtener reservas: {str(e)}"
        )


@router.get(
    "/reservations/{reservation_id}/code",
    status_code=status.HTTP_200_OK,
)
async def get_restaurant_reservation_code(
    reservation_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Get the verification code for a restaurant reservation.
    
    Only the tourist who made the reservation can access this code.
    """
    try:
        # Get the reservation
        result = await db.execute(
            select(RestaurantReservation).where(
                RestaurantReservation.id == reservation_id
            )
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Reserva no encontrada",
            )

        # Check authorization - only the tourist who made the reservation can access the code
        if reservation.user_id != current_tourist.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver el código de esta reserva",
            )

        return {
            "reservation_id": reservation.id,
            "verification_code": reservation.verification_code,
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al obtener código de reserva: {str(e)}"
        )


@router.post(
    "/reservations/{restaurant_id}/{reservation_id}/verify",
    status_code=status.HTTP_200_OK,
)
async def verify_restaurant_reservation(
    restaurant_id: int,
    reservation_id: int,
    verify_data: RestaurantReservationVerify,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Verify a restaurant reservation using a verification code.
    
    Rules:
    - Only the owner of the restaurant can verify reservations
    - If the code is correct, the reservation is marked as verificated
    - If the code is incorrect, an error is returned and the reservation remains untouched
    - Verification is idempotent: if already verified and wrong code is passed, reservation stays verified
    """
    try:
        # Verify that restaurant exists and owner owns it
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
                detail="No tienes permiso para verificar reservas de este restaurante",
            )

        # Get the reservation
        result = await db.execute(
            select(RestaurantReservation).where(
                RestaurantReservation.id == reservation_id,
                RestaurantReservation.restaurant_id == restaurant_id,
            )
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Reserva no encontrada",
            )

        # Check if reservation date is in the past
        reservation_datetime = datetime.combine(
            reservation.reservation_date, reservation.reservation_time
        )
        if reservation_datetime > datetime.now():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Solo se pueden verificar reservas de fechas pasadas",
            )

        # Check if code is correct (case-insensitive comparison)
        code_is_correct = reservation.verification_code.upper() == verify_data.verification_code.upper()
        
        # If code is incorrect, return error (reservation remains untouched)
        if not code_is_correct:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Código de verificación incorrecto",
            )
        
        # Check if reservation was already verified (to avoid double awarding points)
        was_already_verified = reservation.verificated
        
        # If code is correct, mark as verificated (idempotent - safe to set even if already true)
        reservation.verificated = True
        
        # Award gamification points if this is the first verification
        if not was_already_verified:
            # Get the tourist
            result = await db.execute(
                select(Tourist).where(Tourist.id == reservation.user_id)
            )
            tourist = result.scalar_one_or_none()
            
            if tourist:
                # Use the final_price from the reservation (already includes discount if any)
                total_price_dollars = float(reservation.final_price)
                
                # Calculate points: 10 points per dollar paid
                points_to_award = int(total_price_dollars * 10)
                
                # Update tourist's gamification points
                tourist.gamification_points += points_to_award
        
        await db.commit()
        await db.refresh(reservation)

        # Create notification for tourist about reservation verification/confirmation
        # Only send notification if this is the first time being verified
        if not was_already_verified:
            try:
                notification_service = NotificationService(db)
                await notification_service.create_notification(
                    user_id=reservation.user_id,
                    user_type=UserType.TOURIST,
                    notification_type=NotificationType.BOOKING_CONFIRMED,
                    title="Reserva confirmada",
                    message=f"Tu reserva en {restaurant.title} ha sido verificada por el establecimiento",
                    related_entity_id=reservation.id,
                    related_entity_type=RelatedEntityType.BOOKING,
                )
                await db.commit()
                logger.info(f"Created verification notification for tourist {reservation.user_id}")
            except Exception as e:
                logger.warning(f"Failed to create verification notification: {e}")

        return {
            "message": "Reserva verificada exitosamente",
            "reservation_id": reservation.id,
            "verificated": reservation.verificated,
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al verificar reserva: {str(e)}"
        )
