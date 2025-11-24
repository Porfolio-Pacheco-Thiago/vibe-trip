from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import re
from typing import List, Optional
from vibetrip_backend.core.security import hash_password, get_current_tourist
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.tourist import TouristCreate, TouristOut, ReservationOut
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.reservation_status import ReservationStatus

import random
import string
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete
from sqlalchemy.future import select
from vibetrip_backend.core.mailer import send_email

router = APIRouter()


async def delete_expired_tourists(db: AsyncSession):
    """
    Borra turistas no verificados cuyo código de verificación ya expiró.
    """
    try:
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Solo borramos turistas NO verificados con código expirado
        await db.execute(
            delete(Tourist)
            .where(Tourist.code_expiration <= now)
            .where(Tourist.is_verified == False)
        )
        await db.commit()
    except Exception as e:
        # No fallar el registro si la limpieza falla
        await db.rollback()
        # Log el error pero continuar
        pass

def generate_verification_code(length: int = 6) -> str:
    """Genera un código alfanumérico aleatorio"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=length))

@router.post(
    "",
    response_model=TouristOut,
    status_code=status.HTTP_201_CREATED,
    summary="Crear turista",
)
async def create_tourist(
    data: TouristCreate,
    db: AsyncSession = Depends(get_session),
):
    await delete_expired_tourists(db)
    # Validar email único
    result = await db.execute(select(Tourist).where(Tourist.email.ilike(data.email)))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Email ya registrado")

    # Validar contraseña
    if len(data.password) < 8:
        raise HTTPException(status_code=422, detail="La contraseña debe tener al menos 8 caracteres")
    if len(data.password) > 255:
        raise HTTPException(status_code=422, detail="La contraseña no debe exceder los 255 caracteres")
    if not re.search(r'[0-9]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un número")
    if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|`~]', data.password):
        raise HTTPException(status_code=422, detail="La contraseña debe contener al menos un carácter especial")

    # Crear código de verificación y expiración
    code = generate_verification_code()
    expiration = (datetime.now(timezone.utc) + timedelta(minutes=5)).replace(tzinfo=None)

    obj = Tourist(
        email=data.email,
        first_name=data.first_name,
        last_name=data.last_name,
        hashed_password=hash_password(data.password),
        verification_code=code,
        code_expiration=expiration,
        is_verified=False,
        gamification_points=0,
    )
    db.add(obj)
    await db.commit()
    await db.refresh(obj)

    # Enviar email con código
    await send_email(
        to_email=obj.email,
        subject="Verifica tu cuenta",
        body=f"Tu código de verificación es: {code}"
    )

    return obj


@router.get("/reservations/{tourist_id}", response_model= List[ReservationOut],status_code=status.HTTP_200_OK)
async def get_reservations(
    tourist_id:int,
    tourist: Tourist = Depends(get_current_tourist),
    db: AsyncSession = Depends(get_session),
    reservation_status: Optional[ReservationStatus] = Query(None, description="Filter by reservation status (confirmed or cancelled)")
):
    """
    Get all reservations for a tourist.

    Optionally filter by status using the reservation_status query parameter.
    - reservation_status=confirmed: Only confirmed reservations
    - reservation_status=cancelled: Only cancelled reservations
    - No parameter: All reservations
    """
    try:
        result = await db.execute(
            select(Tourist).where(Tourist.id == tourist_id)
        )
        touristBase = result.scalar_one_or_none()
        if not touristBase:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Turista no encontrado",
            )
        if (touristBase.id!= tourist.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para ver las reservas de este usuario",
            )

        list_reservations = []

        # Build query with optional status filter
        restaurant_query = select(RestaurantReservation).where(RestaurantReservation.user_id == tourist_id)
        if reservation_status:
            restaurant_query = restaurant_query.where(RestaurantReservation.status == reservation_status)

        restaurant_reservations = await db.execute(restaurant_query)
        list_reservations_restaurant = restaurant_reservations.scalars().all()


        if list_reservations_restaurant:
            for reservation in list_reservations_restaurant:
                result = await db.execute(
                select(Restaurant)
                .where(Restaurant.id == reservation.restaurant_id)
                )
                restaurant = result.scalar_one_or_none()

                a_reservation = ReservationOut(
                    reservation_id=reservation.id,
                    place_name = restaurant.title,
                    reservation_date= reservation.reservation_date,
                    reservation_time= reservation.reservation_time,
                    attendees= reservation.attendees,
                    restaurant_id=reservation.restaurant_id,
                    status=reservation.status,
                    cancelled_at=reservation.cancelled_at
                )
                list_reservations.append(a_reservation)

        # Build query with optional status filter
        tour_query = select(TourReservation).where(TourReservation.tourist_id == tourist_id)
        if reservation_status:
            tour_query = tour_query.where(TourReservation.status == reservation_status)

        tour_reservations = await db.execute(tour_query)
        list_reservations_tour = tour_reservations.scalars().all()

        if list_reservations_tour:
            for reservation in list_reservations_tour:
                result = await db.execute(
                select(Tour)
                .where(Tour.id == reservation.tour_id)
                )
                tour = result.scalar_one_or_none()

                a_reservation = ReservationOut(
                    reservation_id=reservation.id,
                    place_name= tour.title,
                    reservation_date= reservation.reservation_date,
                    reservation_time= reservation.reservation_time,
                    attendees= reservation.attendees,
                    tour_id=reservation.tour_id,
                    status=reservation.status,
                    cancelled_at=reservation.cancelled_at
                )
                list_reservations.append(a_reservation)

        if len(list_reservations) == 0:
            raise HTTPException(status_code=404, detail=f"There are no reservations for this tourist.")

        return list_reservations
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating looking for reservation: {str(e)}")
    