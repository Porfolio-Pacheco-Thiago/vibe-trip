from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, asc
from sqlalchemy.orm import selectinload
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.schemas.restaurant_resevations import RestaurantReservationBase, RestaurantReservationOut
from vibetrip_backend.core.security import get_current_tourist, get_current_owner
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant

router = APIRouter()


@router.get("/reservations/{restaurant_id}", response_model= List[RestaurantReservationOut],status_code=status.HTTP_200_OK)
async def get_restaurant_reservations(
    restaurant_id:int,
    owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session)
):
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
        if (restaurant.owner_id!= owner.id):  
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este restaurante",
            )
        reservations = await db.execute(
            select(RestaurantReservation)
            .options(selectinload(RestaurantReservation.review))
            .where(RestaurantReservation.restaurant_id == restaurant_id)
            .order_by(
                asc(RestaurantReservation.reservation_date),
                asc(RestaurantReservation.reservation_time)
            )
        )
        
        list_reservations = reservations.scalars().all()
        print(list_reservations)
        if not list_reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas para este restaurante",
            )
        

        formated_list = []
        for reservation in list_reservations:
            print(reservation.user_id) 
            result = await db.execute(
                select(Tourist).where(Tourist.id == reservation.user_id)
            )
            tourist = result.scalar_one_or_none()
            print(tourist)
            if not tourist:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="No hay reservas para este restaurante",
                )
            a_reservation = RestaurantReservationOut(
                restaurant_id=reservation.restaurant_id,
                user_id=reservation.user_id,
                first_name = tourist.first_name,
                last_name = tourist.last_name,
                reservation_date=reservation.reservation_date,
                reservation_time=reservation.reservation_time,
                reservation_duration = reservation.reservation_duration,
                attendees= reservation.attendees
            )
            formated_list.append(a_reservation)

        return [RestaurantReservationOut.model_validate(reservation) for reservation in formated_list]
      
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating looking for reservation: {str(e)}")
    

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
                (RestaurantSlot.slot_date == reservation_in.reservation_date)
            )
        )
        slots = result.scalars().all()

        print("=== DEBUG SLOTS ===")
        for s in slots:
            print(f"Slot: {s.start_time} (type={type(s.start_time)})")
        print(f"Requested time: {reservation_in.reservation_time} (type={type(reservation_in.reservation_time)})")

        # --- Asegurar que reservation_in.time sea un objeto time ---
        if isinstance(reservation_in.reservation_time, str):
            h, m, s = map(int, reservation_in.reservation_time.split(":"))
            reservation_time = time_type(h, m, s)
        else:
            reservation_time = reservation_in.reservation_time

        # --- Buscar coincidencia exacta ---
        matching_slot = next((s for s in slots if s.start_time == reservation_time), None)

        if not matching_slot:
            raise HTTPException(status_code=404, detail="Slot not found for the requested date and time")

        slot = matching_slot        

        if slot is None:
            raise HTTPException(
            status_code=404,
            detail=f"No existe un slot exactamente a las {reservation_in.reservation_time} para este restaurante"
        )
        print(slot.start_time)

        if slot.current_capacity < reservation_in.attendees:
            raise HTTPException(status_code=400, detail="Not enough capacity for this slot")

        slot.current_capacity -= reservation_in.attendees

        
        new_reservation = RestaurantReservation(
            restaurant_id=reservation_in.restaurant_id,
            user_id=current_tourist.id,
            reservation_date=reservation_in.reservation_date,
            reservation_time=reservation_in.reservation_time,
            reservation_duration = slot.duration,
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
