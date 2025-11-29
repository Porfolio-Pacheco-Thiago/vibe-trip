import logging
from typing import List
from datetime import date, timedelta, datetime, timezone
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, asc
from sqlalchemy.orm import selectinload
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.notification import NotificationType, RelatedEntityType, UserType
from vibetrip_backend.schemas.tour_reservations import (
    TourReservationBase,
    TourReservationBaseOut,
    TourReservationVerify,
)
from vibetrip_backend.core.security import get_current_tourist, get_current_owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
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
    "/reservations/{tour_id}",
    response_model=List[TourReservationBaseOut],
    status_code=status.HTTP_200_OK,
)
async def get_tour_reservations(
    tour_id: int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Get confirmed (active) reservations for a tour.

    Only returns reservations with status='confirmed'.
    For cancelled reservations, use the /reservations/{tour_id}/cancelled endpoint.
    """
    try:
        # Verificar que el tour exista
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
            )

        # Validar que el dueño sea el correcto
        result = await db.execute(
            select(ToursAgency).where(ToursAgency.id == tour.agency_id)
        )
        tour_agency = result.scalar_one_or_none()
        if tour_agency.owner_id != owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este tour",
            )

        # Obtener reservas del tour ordenadas por fecha y hora
        result = await db.execute(
            select(TourReservation)
            .options(selectinload(TourReservation.review))
            .options(selectinload(TourReservation.tourist))
            .where(
                TourReservation.tour_id == tour_id,
                TourReservation.status == ReservationStatus.CONFIRMED,
            )
            .order_by(
                asc(TourReservation.reservation_date),
                asc(TourReservation.reservation_time),
            )
        )

        reservations = result.scalars().all()

        if not reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas confirmadas para este tour",
            )

        # Return reservations directly using model_validate
        return [
            TourReservationBaseOut.model_validate(reservation)
            for reservation in reservations
        ]

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al obtener reservas: {str(e)}"
        )


@router.get(
    "/reservations/{tour_id}/cancelled",
    response_model=List[TourReservationBaseOut],
    status_code=status.HTTP_200_OK,
)
async def get_cancelled_tour_reservations(
    tour_id: int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Get cancelled reservations for a tour.

    Only returns reservations with status='cancelled'.
    """
    try:
        # Verificar que el tour exista
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
            )

        # Validar que el dueño sea el correcto
        result = await db.execute(
            select(ToursAgency).where(ToursAgency.id == tour.agency_id)
        )
        tour_agency = result.scalar_one_or_none()
        if tour_agency.owner_id != owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este tour",
            )

        # Obtener reservas canceladas del tour ordenadas por fecha de cancelación
        result = await db.execute(
            select(TourReservation)
            .options(selectinload(TourReservation.review))
            .options(selectinload(TourReservation.tourist))
            .where(
                TourReservation.tour_id == tour_id,
                TourReservation.status == ReservationStatus.CANCELLED,
            )
            .order_by(asc(TourReservation.cancelled_at))
        )

        reservations = result.scalars().all()

        if not reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas canceladas para este tour",
            )

        # Return reservations directly using model_validate
        return [
            TourReservationBaseOut.model_validate(reservation)
            for reservation in reservations
        ]

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al obtener reservas canceladas: {str(e)}"
        )


@router.post("/reservations", status_code=status.HTTP_201_CREATED)
async def create_tour_reservation(
    reservation_in: TourReservationBase,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    try:
        # Validate that tour exists
        result = await db.execute(select(Tour).where(Tour.id == reservation_in.tour_id))
        tour = result.scalar_one_or_none()
        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
            )

        # Try to find existing slot
        result = await db.execute(
            select(TourSlot).where(
                (TourSlot.tour_id == reservation_in.tour_id)
                & (TourSlot.slot_date == reservation_in.reservation_date)
                & (TourSlot.start_time == reservation_in.reservation_time)
            )
        )

        slot: TourSlot | None = result.scalar_one_or_none()

        # If slot doesn't exist, create it from tour availability configuration
        if not slot:
            # Fetch tour availability configuration
            result = await db.execute(
                select(TourOpeningHours).where(
                    TourOpeningHours.tour_id == reservation_in.tour_id
                )
            )
            availability = result.scalar_one_or_none()

            if not availability:
                raise HTTPException(
                    status_code=404, detail="Tour availability configuration not found"
                )

            # Validate that the requested time is within operating hours for this day
            day_of_week = reservation_in.reservation_date.weekday()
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

            if open_hour is None or close_hour is None:
                raise HTTPException(
                    status_code=400,
                    detail="Tour is not available on this day of the week",
                )

            if not (open_hour <= reservation_in.reservation_time < close_hour):
                raise HTTPException(
                    status_code=400,
                    detail=f"Requested time is outside tour operating hours ({open_hour} - {close_hour})",
                )

            # Create new slot with max capacity from configuration
            slot = TourSlot(
                tour_id=reservation_in.tour_id,
                slot_date=reservation_in.reservation_date,
                start_time=reservation_in.reservation_time,
                duration=availability.duration,
                current_capacity=availability.capacity,
            )
            db.add(slot)

        # Check capacity
        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(
                status_code=400, detail="Not enough capacity for this slot"
            )

        # Update slot capacity
        slot.current_capacity -= reservation_in.attendees

        # Handle gamification points usage and calculate final price
        base_price = Decimal(str(tour.price)) * Decimal(str(reservation_in.attendees))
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

        new_reservation = TourReservation(
            tour_id=reservation_in.tour_id,
            tourist_id=current_tourist.id,
            reservation_date=reservation_in.reservation_date,
            reservation_time=reservation_in.reservation_time,
            reservation_duration=slot.duration,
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
        db.add(slot)

        await db.commit()
        await db.refresh(new_reservation)

        # Send confirmation email with verification code
        # Email failures don't fail the reservation
        try:
            html_body = create_reservation_email_html(
                first_name=reservation_in.first_name,
                last_name=reservation_in.last_name,
                verification_code=verification_code,
                reservation_type="tour",
                establishment_name=tour.title,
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

        # Get tour agency for owner notification
        result = await db.execute(
            select(ToursAgency).where(ToursAgency.id == tour.agency_id)
        )
        tour_agency = result.scalar_one_or_none()

        # Create notifications after successful reservation commit
        # Notification for tourist: reservation created
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=current_tourist.id,
                user_type=UserType.TOURIST,
                notification_type=NotificationType.BOOKING_CREATED,
                title="Reserva creada",
                message=f"Tu reserva en {tour.title} ha sido creada exitosamente",
                related_entity_id=new_reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created booking notification for tourist {current_tourist.id}")
        except Exception as e:
            logger.warning(f"Failed to create tourist notification for tour reservation: {e}")

        # Notification for owner: new reservation received
        if tour_agency:
            try:
                notification_service = NotificationService(db)
                await notification_service.create_notification(
                    user_id=tour_agency.owner_id,
                    user_type=UserType.ESTABLISHMENT_OWNER,
                    notification_type=NotificationType.BOOKING_CREATED,
                    title="Nueva reserva",
                    message=f"Has recibido una nueva reserva en {tour.title}",
                    related_entity_id=new_reservation.id,
                    related_entity_type=RelatedEntityType.BOOKING,
                )
                await db.commit()
                logger.info(f"Created booking notification for owner {tour_agency.owner_id}")
            except Exception as e:
                logger.warning(f"Failed to create owner notification for tour reservation: {e}")

            # Check if slot is now full and notify owner
            if slot.current_capacity == 0:
                try:
                    notification_service = NotificationService(db)
                    await notification_service.create_notification(
                        user_id=tour_agency.owner_id,
                        user_type=UserType.ESTABLISHMENT_OWNER,
                        notification_type=NotificationType.SLOT_FULL,
                        title="Slot lleno",
                        message=f"El slot de {reservation_in.reservation_time} del {reservation_in.reservation_date} en {tour.title} está lleno",
                        related_entity_id=slot.id,
                        related_entity_type=RelatedEntityType.BOOKING,
                    )
                    await db.commit()
                    logger.info(f"Created slot full notification for owner {tour_agency.owner_id}")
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
async def cancel_tour_reservation(
    reservation_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Cancel a tour reservation.

    Rules:
    - Only the tourist who made the reservation can cancel it
    - Reservation must be at least 24 hours in the future
    - Reservation must be in 'confirmed' status
    - Once cancelled, a reservation cannot be reactivated
    """
    try:
        # Get the reservation
        result = await db.execute(
            select(TourReservation).where(TourReservation.id == reservation_id)
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Reserva no encontrada"
            )

        # Check authorization - only the tourist who made the reservation can cancel
        if reservation.tourist_id != current_tourist.id:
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

        # Get tour information for email
        tour_result = await db.execute(
            select(Tour).where(Tour.id == reservation.tour_id)
        )
        tour = tour_result.scalar_one_or_none()

        # Cancel the reservation
        reservation.status = ReservationStatus.CANCELLED
        reservation.cancelled_at = datetime.now(timezone.utc)

        # Restore slot capacity only if slot exists and matches reservation duration
        # (availability might have changed since reservation was made)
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

        # Send cancellation email in background (non-blocking)
        async def send_cancellation_email_background():
            try:
                html_body = create_cancellation_email_html(
                    first_name=reservation.first_name,
                    last_name=reservation.last_name,
                    verification_code=reservation.verification_code,
                    reservation_type="tour",
                    establishment_name=tour.title if tour else "Tour",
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
        if tour:
            # Get tour agency for owner notification
            result = await db.execute(
                select(ToursAgency).where(ToursAgency.id == tour.agency_id)
            )
            tour_agency = result.scalar_one_or_none()
            if tour_agency:
                try:
                    notification_service = NotificationService(db)
                    await notification_service.create_notification(
                        user_id=tour_agency.owner_id,
                        user_type=UserType.ESTABLISHMENT_OWNER,
                        notification_type=NotificationType.BOOKING_CANCELLED,
                        title="Reserva cancelada",
                        message=f"Una reserva en {tour.title} ha sido cancelada por el turista",
                        related_entity_id=reservation.id,
                        related_entity_type=RelatedEntityType.BOOKING,
                    )
                    await db.commit()
                    logger.info(f"Created cancellation notification for owner {tour_agency.owner_id}")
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
    "/reservations/{tour_id}/{reservation_id}/cancel", status_code=status.HTTP_200_OK
)
async def cancel_tour_reservation_by_owner(
    tour_id: int,
    reservation_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Cancel a tour reservation (owner perspective).

    Rules:
    - Only the owner of the tour agency that owns the tour can cancel
    - No 24-hour restriction (owners can cancel anytime)
    - Reservation must be in 'confirmed' status
    - Once cancelled, a reservation cannot be reactivated
    - Slot capacity is restored when reservation is cancelled
    """
    try:
        # Get the tour and verify it exists
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
            )

        # Verify owner owns the tour agency
        result = await db.execute(
            select(ToursAgency).where(ToursAgency.id == tour.agency_id)
        )
        tour_agency = result.scalar_one_or_none()

        if not tour_agency or tour_agency.owner_id != current_owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para cancelar reservas de este tour",
            )

        # Get the reservation
        result = await db.execute(
            select(TourReservation).where(
                TourReservation.id == reservation_id, TourReservation.tour_id == tour_id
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

        # Send cancellation email in background (non-blocking)
        async def send_cancellation_email_background():
            try:
                html_body = create_cancellation_email_html(
                    first_name=reservation.first_name,
                    last_name=reservation.last_name,
                    verification_code=reservation.verification_code,
                    reservation_type="tour",
                    establishment_name=tour.title if tour else "Tour",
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
                user_id=reservation.tourist_id,
                user_type=UserType.TOURIST,
                notification_type=NotificationType.BOOKING_CANCELLED,
                title="Reserva cancelada",
                message=f"Tu reserva en {tour.title} ha sido cancelada por el establecimiento",
                related_entity_id=reservation.id,
                related_entity_type=RelatedEntityType.BOOKING,
            )
            await db.commit()
            logger.info(f"Created cancellation notification for tourist {reservation.tourist_id}")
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
    "/{tour_id}/reservations/me",
    response_model=List[TourReservationBaseOut],
    status_code=status.HTTP_200_OK,
)
async def get_my_tour_reservations(
    tour_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Get the current tourist's reservations for a specific tour.

    This endpoint allows tourists to view their own reservations for a tour,
    which is useful when they want to create a review and need to select which
    reservation corresponds to their experience.

    Returns only confirmed reservations ordered by date and time.
    """
    try:
        # Verify that tour exists
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
            )

        # Get tourist's reservations for this tour
        reservations = await db.execute(
            select(TourReservation)
            .options(selectinload(TourReservation.review))
            .options(selectinload(TourReservation.tourist))
            .where(
                TourReservation.tour_id == tour_id,
                TourReservation.tourist_id == current_tourist.id,
                TourReservation.status == ReservationStatus.CONFIRMED,
            )
            .order_by(
                asc(TourReservation.reservation_date),
                asc(TourReservation.reservation_time),
            )
        )

        list_reservations = reservations.scalars().all()

        # Return empty list if no reservations found (not an error - tourist just hasn't made any)
        return [
            TourReservationBaseOut.model_validate(reservation)
            for reservation in list_reservations
        ]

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
async def get_tour_reservation_code(
    reservation_id: int,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Get the verification code for a tour reservation.
    
    Only the tourist who made the reservation can access this code.
    """
    try:
        # Get the reservation
        result = await db.execute(
            select(TourReservation).where(
                TourReservation.id == reservation_id
            )
        )
        reservation = result.scalar_one_or_none()

        if not reservation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Reserva no encontrada",
            )

        # Check authorization - only the tourist who made the reservation can access the code
        if reservation.tourist_id != current_tourist.id:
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
    "/reservations/{tour_id}/{reservation_id}/verify",
    status_code=status.HTTP_200_OK,
)
async def verify_tour_reservation(
    tour_id: int,
    reservation_id: int,
    verify_data: TourReservationVerify,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Verify a tour reservation using a verification code.
    
    Rules:
    - Only the owner of the tour agency that owns the tour can verify reservations
    - If the code is correct, the reservation is marked as verificated
    - If the code is incorrect, an error is returned and the reservation remains untouched
    - Verification is idempotent: if already verified and wrong code is passed, reservation stays verified
    """
    try:
        # Verify that tour exists and owner owns it
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tour no encontrado",
            )

        # Verify owner owns the tour agency
        result = await db.execute(
            select(ToursAgency).where(ToursAgency.id == tour.agency_id)
        )
        tour_agency = result.scalar_one_or_none()

        if not tour_agency or tour_agency.owner_id != current_owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para verificar reservas de este tour",
            )

        # Get the reservation
        result = await db.execute(
            select(TourReservation).where(
                TourReservation.id == reservation_id,
                TourReservation.tour_id == tour_id,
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
                select(Tourist).where(Tourist.id == reservation.tourist_id)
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
                    user_id=reservation.tourist_id,
                    user_type=UserType.TOURIST,
                    notification_type=NotificationType.BOOKING_CONFIRMED,
                    title="Reserva confirmada",
                    message=f"Tu reserva en {tour.title} ha sido verificada por el establecimiento",
                    related_entity_id=reservation.id,
                    related_entity_type=RelatedEntityType.BOOKING,
                )
                await db.commit()
                logger.info(f"Created verification notification for tourist {reservation.tourist_id}")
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
