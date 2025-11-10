from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.schemas.restaurant_resevations import RestaurantReservationBase
from vibetrip_backend.core.security import get_current_tourist
from vibetrip_backend.models.tourist import Tourist

router = APIRouter()


@router.post("/reservations", status_code=status.HTTP_201_CREATED)
async def create_restaurant_reservation(
    reservation_in: RestaurantReservationBase,
    current_tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    try:
        result = await db.execute(
            select(RestaurantSlot).where(
                (RestaurantSlot.restaurant_id == reservation_in.restaurant_id) &
                (RestaurantSlot.slot_date == reservation_in.date) &
                (RestaurantSlot.start_time == reservation_in.time)
            )
        )
        slot: RestaurantSlot = result.scalars().first()

        if not slot:
            raise HTTPException(status_code=404, detail="Restaurant slot not found")

        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(status_code=400, detail="Not enough capacity for this slot")

        slot.current_capacity -= reservation_in.attendees

        new_reservation = RestaurantReservation(
            restaurant_id=reservation_in.restaurant_id,
            user_id=current_tourist.id,
            reservation_date=reservation_in.date,
            reservation_time=reservation_in.time,
            attendees=reservation_in.attendees
        )

        db.add(new_reservation)
        db.add(slot)

        await db.commit()
        await db.refresh(new_reservation)

        return {"message": "Reservation created successfully"}

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating reservation: {str(e)}")
