from typing import List
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, asc
from sqlalchemy.orm import selectinload
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.schemas.restaurant_resevations import RestaurantReservationBase, RestaurantReservationOut, ReservationConfirmationOut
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
            .options(selectinload(RestaurantReservation.user))
            .where(RestaurantReservation.restaurant_id == restaurant_id)
            .order_by(
                asc(RestaurantReservation.reservation_date),
                asc(RestaurantReservation.reservation_time)
            )
        )
        
        list_reservations = reservations.scalars().all()
        if not list_reservations:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No hay reservas para este restaurante",
            )
        

        # Return reservations directly using the model
        return [RestaurantReservationOut.model_validate(reservation) for reservation in list_reservations]
      
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error retrieving reservation: {str(e)}")
    

def process_payment(
    payment_method: "PaymentMethod",
    card_number: str | None,
    card_name: str | None,
    expiry_date: str | None,
    cvv: str | None,
) -> tuple[bool, str | None]:
    """
    Process payment for the reservation.
    
    SECURITY NOTE: This is a mock implementation for MVP/demo purposes.
    In production, card data must be:
    1. Transmitted over HTTPS only
    2. Never logged or stored in plain text
    3. Sent directly to a PCI-compliant payment gateway (Stripe, MercadoPago, etc.)
    4. Handled with proper encryption and tokenization
    5. Subject to 3D Secure authentication where applicable

    Returns:
        tuple: (payment_success, error_message)
    """
    from vibetrip_backend.models.payment_method import PaymentMethod

    # Validate card payment fields
    if payment_method == PaymentMethod.TARJETA:
        if not all([card_number, card_name, expiry_date, cvv]):
            return False, "Todos los campos de tarjeta son requeridos para pago con tarjeta"

        # Basic card number validation (should be numeric and 13-19 digits)
        if not card_number.replace(" ", "").isdigit():
            return False, "Número de tarjeta inválido"

        card_digits = card_number.replace(" ", "")
        if len(card_digits) < 13 or len(card_digits) > 19:
            return False, "Número de tarjeta debe tener entre 13 y 19 dígitos"

        # Validate CVV (3-4 digits)
        if not cvv.isdigit() or len(cvv) < 3 or len(cvv) > 4:
            return False, "CVV inválido"

        # Validate expiry date (MM/YY format, not in the past)
        try:
            exp_month, exp_year = expiry_date.split("/")
            exp_month = int(exp_month)
            exp_year = int(exp_year)
            # Assume years 00-99 are 2000-2099
            if exp_year < 100:
                exp_year += 2000
            # Validate month range
            if exp_month < 1 or exp_month > 12:
                return False, "Mes de expiración inválido"
            # Card expires at the end of the month
            from datetime import datetime
            # Get last day of expiry month
            if exp_month == 12:
                exp_last_day = datetime(exp_year + 1, 1, 1)
            else:
                exp_last_day = datetime(exp_year, exp_month + 1, 1)
            # Subtract one second to get the last moment of the expiry month
            from datetime import timedelta
            exp_last_day = exp_last_day - timedelta(seconds=1)
            if datetime.now() > exp_last_day:
                return False, "La tarjeta está expirada"
        except ValueError:
            return False, "Fecha de expiración inválida"

        # In a real implementation, here we would:
        # 1. Call a payment gateway API (Stripe, MercadoPago, etc.)
        # 2. Handle 3D Secure authentication
        # 3. Get confirmation from the payment provider
        # For MVP/demo purposes, we simulate successful payment
        return True, None

    elif payment_method == PaymentMethod.TRANSFERENCIA:
        # For bank transfer, we might just confirm the reservation
        # and wait for the transfer to be verified manually
        return True, None

    elif payment_method == PaymentMethod.EFECTIVO:
        # For cash, the reservation is confirmed but payment is pending
        return True, None

    elif payment_method == PaymentMethod.MERCADOPAGO:
        # In a real implementation, redirect to MercadoPago
        return True, None

    return False, "Método de pago no válido"


def calculate_total_price(attendees: int, base_price_per_person: float = 1000.0) -> float:
    """
    Calculate total price for the reservation.

    In a real implementation, this would fetch the price from the restaurant/tour.
    For now, we use a default base price per person.
    """
    return attendees * base_price_per_person


@router.post("/reservations", response_model=ReservationConfirmationOut, status_code=status.HTTP_201_CREATED)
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
                detail="Restaurante no encontrado"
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
                detail="No se encontró configuración de horarios para este restaurante"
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
                detail=f"Hora de reserva inválida: {reservation_time}. Solo se permiten horas exactas (ej: 14:00, 16:00)"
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
                detail=f"El restaurante está cerrado el día solicitado"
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
                detail=f"Hora de reserva inválida: {reservation_time}. Los horarios disponibles son: {', '.join(str(s) for s in valid_slots)}"
            )

        # Get or create the slot entry in the database
        result = await db.execute(
            select(RestaurantSlot).where(
                (RestaurantSlot.restaurant_id == reservation_in.restaurant_id) &
                (RestaurantSlot.slot_date == reservation_in.reservation_date) &
                (RestaurantSlot.start_time == reservation_time)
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
                detail=f"No hay suficiente capacidad. Capacidad disponible: {slot.current_capacity}, solicitada: {reservation_in.attendees}"
            )

        # Calculate total price
        total_price = calculate_total_price(reservation_in.attendees)

        # Process payment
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

        # Create reservation with payment information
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
            # Payment information
            payment_method=reservation_in.payment_method,
            payment_confirmed=payment_success,
            total_price=total_price,
        )

        db.add(new_reservation)
        await db.commit()
        await db.refresh(new_reservation)

        # Return complete reservation details
        return ReservationConfirmationOut(
            message="Reserva confirmada exitosamente",
            reservation_id=new_reservation.id,
            payment_confirmed=payment_success,
            total_price=total_price,
            reservation_details=RestaurantReservationOut.model_validate(new_reservation)
        )

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating reservation: {str(e)}")
