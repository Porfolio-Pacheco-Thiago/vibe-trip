from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, asc
from sqlalchemy.orm import selectinload
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.schemas.tour_reservations import TourReservationBase, TourReservationBaseOut
from vibetrip_backend.core.security import get_current_tourist, get_current_owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tours_agency import ToursAgency
router = APIRouter()

@router.get(
    "/reservations/{tour_id}",
    response_model=List[TourReservationBaseOut],
    status_code=status.HTTP_200_OK
)
async def get_tour_reservations(
    tour_id: int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session)
):
    try:
        # Verificar que el tour exista
        result = await db.execute(select(Tour).where(Tour.id == tour_id))
        tour = result.scalar_one_or_none()

        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tour no encontrado"
            )

        # Validar que el dueño sea el correcto
        result = await db.execute(select(ToursAgency).where(ToursAgency.id == tour.agency_id))
        tour_agency = result.scalar_one_or_none()
        if tour_agency.owner_id != owner.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este tour"
            )

        # Obtener reservas del tour ordenadas por fecha y hora
        result = await db.execute(
            select(TourReservation)
            .options(selectinload(TourReservation.review))
            .options(selectinload(TourReservation.tourist))
            .where(TourReservation.tour_id == tour_id)
            .order_by(
                asc(TourReservation.reservation_date),
                asc(TourReservation.reservation_time)
            )
        )

        reservations = result.scalars().all()

        if not reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas para este tour"
            )
        
        # Return reservations directly using model_validate
        return [TourReservationBaseOut.model_validate(reservation) for reservation in reservations]


    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error al obtener reservas: {str(e)}")

@router.post("/reservations", status_code=status.HTTP_201_CREATED)
async def create_tour_reservation(
    reservation_in: TourReservationBase,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    try:
        # Validate that tour exists
        result = await db.execute(
            select(Tour).where(Tour.id == reservation_in.tour_id)
        )
        tour = result.scalar_one_or_none()
        if not tour:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tour no encontrado"
            )

        print(
            "📅 Debug filters:",
            reservation_in.tour_id,
            reservation_in.reservation_date,
        )
        result = await db.execute(
            select(TourSlot)
            .where(
                (TourSlot.tour_id == reservation_in.tour_id) 
                &
                (TourSlot.slot_date == reservation_in.reservation_date) 
                &
                (TourSlot.start_time == reservation_in.reservation_time)
            )
        )
        
        slot: TourSlot | None = result.scalar_one_or_none()

        if not slot:
            raise HTTPException(status_code=404, detail=f"Tour slot not found {slot}")

        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(status_code=400, detail="Not enough capacity for this slot")

        # Calculate total price
        # In a real implementation, fetch from tour pricing
        total_price = reservation_in.attendees * 1000.0

        # Process payment using the same function as restaurant reservations
        from vibetrip_backend.api.v1.restaurant_reservations import process_payment
        
        payment_success, error_message = process_payment(
            reservation_in.payment_method,
            reservation_in.card_number,
            reservation_in.card_name,
            reservation_in.expiry_date,
            reservation_in.cvv,
        )

        if not payment_success:
            raise HTTPException(
                status_code=400,
                detail=f"Error procesando el pago: {error_message}"
            )

        # Only update slot capacity if payment is successful
        slot.current_capacity -= reservation_in.attendees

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
            # Payment information
            payment_method=reservation_in.payment_method,
            payment_confirmed=payment_success,
            total_price=total_price,
        )

        db.add(new_reservation)
        db.add(slot)

        await db.commit()
        await db.refresh(new_reservation)

        return {
            "message": "Reserva confirmada exitosamente",
            "reservation_id": new_reservation.id,
            "payment_confirmed": payment_success,
            "total_price": total_price,
        }

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating reservation: {str(e)}")