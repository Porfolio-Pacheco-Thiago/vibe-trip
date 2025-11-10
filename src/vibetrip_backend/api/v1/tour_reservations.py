from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.schemas.tour_reservations import TourReservationBase
from vibetrip_backend.core.security import get_current_tourist
from vibetrip_backend.models.tourist import Tourist
router = APIRouter()


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_tour_reservation(
    reservation_in: TourReservationBase,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    try:
        if not isinstance(current_tourist, Tourist):
            raise HTTPException(status_code=403, detail="Only tourists can create reservations")
        
        result = await db.execute(
            select(TourSlot).where(
                (TourSlot.tour_id == reservation_in.tour_id) &
                (TourSlot.slot_date == reservation_in.date) &
                (TourSlot.start_time == reservation_in.time)
            )
        )
        slot: TourSlot = result.scalars().first()

        if not slot:
            raise HTTPException(status_code=404, detail="Tour slot not found")

        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(status_code=400, detail="Not enough capacity for this slot")

        slot.current_capacity -= reservation_in.attendees

        new_reservation = TourReservation(
            tour_id=reservation_in.tour_id,
            tourist_id=reservation_in.tourist_id,
            date=reservation_in.date,
            time=reservation_in.time,
            attendees=reservation_in.attendees  # corregido, antes estaba reservation_in.time
        )

        db.add(new_reservation)
        db.add(slot)

        await db.commit()
        await db.refresh(new_reservation)

        return {"message": "Reservation created successfully"}

    except HTTPException:
        # Si es una excepción que ya sabemos (404, 400, 403), la propagamos
        raise
    except Exception as e:
        await db.rollback()
        # Esto te ayuda a debuggear el error real
        raise HTTPException(status_code=500, detail=f"Error creating reservation: {str(e)}")