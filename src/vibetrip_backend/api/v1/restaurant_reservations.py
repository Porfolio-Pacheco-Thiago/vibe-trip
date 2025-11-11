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
        from datetime import time as time_type

        # --- Buscar todos los slots de ese restaurante y fecha ---
        result = await db.execute(
            select(RestaurantSlot).where(
                (RestaurantSlot.restaurant_id == reservation_in.restaurant_id) &
                (RestaurantSlot.slot_date == reservation_in.date)
            )
        )
        slots = result.scalars().all()

        print("=== DEBUG SLOTS ===")
        for s in slots:
            print(f"Slot: {s.start_time} (type={type(s.start_time)})")
        print(f"Requested time: {reservation_in.time} (type={type(reservation_in.time)})")

        # --- Asegurar que reservation_in.time sea un objeto time ---
        if isinstance(reservation_in.time, str):
            h, m, s = map(int, reservation_in.time.split(":"))
            reservation_time = time_type(h, m, s)
        else:
            reservation_time = reservation_in.time

        # --- Buscar coincidencia exacta ---
        matching_slot = next((s for s in slots if s.start_time == reservation_time), None)

        if not matching_slot:
            raise HTTPException(status_code=400, detail="El horario no coincide con ningún slot disponible")

        slot = matching_slot        

        if slot is None:
            raise HTTPException(
            status_code=404,
            detail=f"No existe un slot exactamente a las {reservation_in.time} para este restaurante"
        )
        print(slot.start_time)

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
