"""Admin endpoints for owner-scoped resources.

These endpoints allow admins to perform owner operations by explicitly
providing the owner_id parameter, bypassing the normal owner authentication.
"""

import json
import logging
import re
from datetime import date, datetime, time, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import delete, select, asc
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_admin
from vibetrip_backend.core.storage import (
    delete_image_file,
    delete_pdf_file,
    MAX_IMAGES_PER_RESTAURANT,
    MAX_IMAGES_PER_TOUR,
    MAX_IMAGES_PER_TOUR_AGENCY,
    save_owner_upload_file,
    save_restaurant_image_file,
    save_restaurant_pdf_file,
    save_tour_image_file,
    save_tour_agency_image_file,
    validate_image_file,
    validate_pdf_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.admin import Admin
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_image import RestaurantImage
from vibetrip_backend.models.restaurant_opening_hours import RestaurantOpeningHours
from vibetrip_backend.models.restaurant_slot import RestaurantSlot
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.reservation_status import ReservationStatus
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_image import TourImage
from vibetrip_backend.models.tour_opening_hours import TourOpeningHours
from vibetrip_backend.models.tour_slot import TourSlot
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tours_agency_image import ToursAgencyImage
from vibetrip_backend.schemas.owner import (
    LocationUpdate as OwnerLocationUpdate,
    OwnerAttributes,
    OwnerOut,
)
from vibetrip_backend.schemas.restaurant import (
    LocationUpdate as RestaurantLocationUpdate,
    RestaurantAttributes,
    RestaurantCreate,
    RestaurantOut,
)
from vibetrip_backend.schemas.restaurant_opening_hours import (
    DaySchedule,
    RestaurantAvailabilityCreate,
    RestaurantAvailabilityOut,
    RestaurantAvailabilityUpdate,
    TourAvailabilityCreate,
    TourAvailabilityOut,
    TourAvailabilityUpdate,
)
from vibetrip_backend.schemas.restaurant_image import (
    RestaurantImageOut,
    RestaurantImageUploadResponse,
)
from vibetrip_backend.schemas.tour import TourAttributes, TourIn, TourOut
from vibetrip_backend.schemas.tour_image import (
    TourImageOut,
    TourImageUploadResponse,
)
from vibetrip_backend.schemas.tours_agency import (
    LocationUpdate as ToursAgencyLocationUpdate,
    ToursAgencyAttributes,
    ToursAgencyCreate,
    ToursAgencyOut,
)
from vibetrip_backend.schemas.tours_agency_image import (
    ToursAgencyImageOut,
    ToursAgencyImageUploadResponse,
)
from sqlalchemy import func

router = APIRouter()
logger = logging.getLogger(__name__)


async def _validate_owner_exists(db: AsyncSession, owner_id: int) -> Owner:
    """Validate that an owner exists and return it."""
    result = await db.execute(select(Owner).where(Owner.id == owner_id))
    owner = result.scalar_one_or_none()
    if not owner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Dueño con id {owner_id} no encontrado",
        )
    return owner


def _day_schedule_to_time_fields(day_schedule: DaySchedule | None) -> tuple[time | None, time | None]:
    """Convert DaySchedule (integer hours) to (open_hour, close_hour) time tuple."""
    if day_schedule is None:
        return (None, None)
    open_time = time(hour=day_schedule.opening_hour, minute=0, second=0)
    close_time = time(hour=day_schedule.closing_hour, minute=0, second=0)
    return (open_time, close_time)


def _time_fields_to_day_schedule(open_hour: time | None, close_hour: time | None) -> DaySchedule | None:
    """Convert (open_hour, close_hour) time tuple to DaySchedule (integer hours)."""
    if open_hour is None or close_hour is None:
        return None
    return DaySchedule(opening_hour=open_hour.hour, closing_hour=close_hour.hour)


# =====================
# Owner Profile Endpoints
# =====================

@router.put(
    "/owners/{owner_id}",
    response_model=OwnerOut,
)
async def admin_update_owner(
    owner_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
    name: Optional[str] = Form(None),
    contact_phone: Optional[str] = Form(None),
    contact_email: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    website: Optional[str] = Form(None),
    social_networks: Optional[str] = Form(None),
    profile_picture: Optional[UploadFile] = File(None),
):
    """
    Admin endpoint: Update an owner's profile.
    """
    owner = await _validate_owner_exists(db, owner_id)

    if name is not None:
        if len(name.strip()) == 0:
            raise HTTPException(status_code=422, detail="El nombre no puede estar vacío")
        if len(name) > 150:
            raise HTTPException(status_code=422, detail="El nombre no debe exceder 150 caracteres")
        owner.name = name

    if contact_phone is not None:
        if contact_phone.strip():
            digits_only = re.sub(r"\D", "", contact_phone)
            if len(digits_only) < 10:
                raise HTTPException(status_code=422, detail="El número de teléfono debe tener al menos 10 dígitos")
            owner.contact_phone = contact_phone
        else:
            owner.contact_phone = None

    if contact_email is not None:
        owner.contact_email = contact_email

    if description is not None:
        owner.description = description

    if website is not None:
        if website.strip():
            url_pattern = r"^https?://.+\..+"
            if not re.match(url_pattern, website):
                raise HTTPException(status_code=422, detail="El sitio web debe ser una URL válida")
            owner.website = website
        else:
            owner.website = None

    if social_networks is not None:
        if social_networks.strip():
            try:
                networks = json.loads(social_networks)
            except json.JSONDecodeError:
                raise HTTPException(status_code=422, detail="social_networks debe ser un JSON válido")
            url_pattern = r"^https?://.+\..+"
            for url in networks:
                if not re.match(url_pattern, url):
                    raise HTTPException(status_code=422, detail=f"'{url}' no es una URL válida")
            owner.social_networks = networks
        else:
            owner.social_networks = None

    if profile_picture is not None:
        validate_image_file(profile_picture)
        if owner.profile_picture_url:
            try:
                delete_image_file(owner.profile_picture_url)
            except:
                pass
        try:
            image_url, file_size = await save_owner_upload_file(profile_picture, owner_id)
            owner.profile_picture_url = image_url
            owner.profile_picture_original_filename = profile_picture.filename or "unknown"
            owner.profile_picture_file_size = file_size
            owner.profile_picture_mime_type = profile_picture.content_type or "image/jpeg"
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")

    await db.commit()
    await db.refresh(owner)
    return owner


@router.put(
    "/owners/{owner_id}/location",
    response_model=OwnerLocationUpdate,
)
async def admin_update_owner_location(
    owner_id: int,
    payload: OwnerLocationUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update an owner's location.
    """
    owner = await _validate_owner_exists(db, owner_id)

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(owner, field, value)

    await db.commit()
    await db.refresh(owner)
    return owner


# =====================
# Restaurant Endpoints
# =====================

@router.post(
    "/owners/{owner_id}/restaurants",
    response_model=RestaurantOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_restaurant(
    owner_id: int,
    payload: RestaurantCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a restaurant on behalf of an owner.
    """
    await _validate_owner_exists(db, owner_id)

    restaurant = Restaurant(
        owner_id=owner_id,
        description=payload.description,
        title=payload.title,
        capacity=payload.capacity,
        contact_email=payload.contact_email,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
        contact_phone=payload.contact_phone,
        social_networks=payload.social_networks,
        website=payload.website,
    )

    db.add(restaurant)
    try:
        await db.commit()
        await db.refresh(restaurant)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Error al crear el restaurante")

    return restaurant


@router.put(
    "/restaurants/{restaurant_id}",
    response_model=RestaurantOut,
)
async def admin_update_restaurant(
    restaurant_id: int,
    payload: RestaurantAttributes,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a restaurant.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)

    await db.commit()
    await db.refresh(restaurant)
    return restaurant


@router.put(
    "/restaurants/{restaurant_id}/location",
    response_model=RestaurantLocationUpdate,
)
async def admin_update_restaurant_location(
    restaurant_id: int,
    payload: RestaurantLocationUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a restaurant's location.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(restaurant, field, value)

    await db.commit()
    await db.refresh(restaurant)
    return restaurant


@router.put(
    "/restaurants/{restaurant_id}/menu",
    response_model=RestaurantOut,
)
async def admin_update_restaurant_menu(
    restaurant_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
    menu_pdf: UploadFile = File(...),
):
    """
    Admin endpoint: Upload or update a restaurant's menu PDF.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    validate_pdf_file(menu_pdf)

    if restaurant.menu_pdf_url:
        try:
            delete_pdf_file(restaurant.menu_pdf_url)
        except:
            pass

    try:
        pdf_url, file_size = await save_restaurant_pdf_file(menu_pdf, restaurant_id)
        restaurant.menu_pdf_url = pdf_url
        restaurant.menu_pdf_filename = menu_pdf.filename or "menu.pdf"
        restaurant.menu_pdf_size = file_size
        restaurant.menu_pdf_uploaded_at = datetime.now(timezone.utc).replace(tzinfo=None)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")

    await db.commit()
    await db.refresh(restaurant)
    return restaurant


@router.post(
    "/restaurants/{restaurant_id}/images",
    response_model=RestaurantImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_upload_restaurant_image(
    restaurant_id: int,
    file: UploadFile = File(...),
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Upload an image for a restaurant.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    count_result = await db.execute(
        select(func.count(RestaurantImage.id)).where(RestaurantImage.restaurant_id == restaurant_id)
    )
    image_count = count_result.scalar_one()

    if image_count >= MAX_IMAGES_PER_RESTAURANT:
        raise HTTPException(
            status_code=400,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_RESTAURANT} imágenes por restaurante",
        )

    validate_image_file(file)

    try:
        image_url, file_size = await save_restaurant_image_file(file, restaurant_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")

    image = RestaurantImage(
        restaurant_id=restaurant_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return RestaurantImageUploadResponse(
        id=image.id,
        restaurant_id=image.restaurant_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.delete(
    "/restaurants/{restaurant_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def admin_delete_restaurant_image(
    restaurant_id: int,
    image_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Delete an image from a restaurant.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    image_result = await db.execute(
        select(RestaurantImage).where(
            RestaurantImage.id == image_id,
            RestaurantImage.restaurant_id == restaurant_id,
        )
    )
    image = image_result.scalar_one_or_none()

    if not image:
        raise HTTPException(status_code=404, detail="Imagen no encontrada")

    delete_image_file(image.image_url)
    await db.delete(image)
    await db.commit()


@router.post(
    "/restaurants/{restaurant_id}/availability",
    response_model=RestaurantAvailabilityOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_restaurant_availability(
    restaurant_id: int,
    payload: RestaurantAvailabilityCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create availability configuration for a restaurant.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    # Check if availability already exists
    result = await db.execute(
        select(RestaurantOpeningHours).where(RestaurantOpeningHours.restaurant_id == restaurant_id)
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail="La disponibilidad ya existe para este restaurante. Use PUT para actualizar."
        )

    monday_open, monday_close = _day_schedule_to_time_fields(payload.monday)
    tuesday_open, tuesday_close = _day_schedule_to_time_fields(payload.tuesday)
    wednesday_open, wednesday_close = _day_schedule_to_time_fields(payload.wednesday)
    thursday_open, thursday_close = _day_schedule_to_time_fields(payload.thursday)
    friday_open, friday_close = _day_schedule_to_time_fields(payload.friday)
    saturday_open, saturday_close = _day_schedule_to_time_fields(payload.saturday)
    sunday_open, sunday_close = _day_schedule_to_time_fields(payload.sunday)

    availability = RestaurantOpeningHours(
        restaurant_id=restaurant_id,
        capacity=payload.capacity,
        duration=payload.duration,
        monday_open_hour=monday_open,
        monday_close_hour=monday_close,
        tuesday_open_hour=tuesday_open,
        tuesday_close_hour=tuesday_close,
        wednesday_open_hour=wednesday_open,
        wednesday_close_hour=wednesday_close,
        thursday_open_hour=thursday_open,
        thursday_close_hour=thursday_close,
        friday_open_hour=friday_open,
        friday_close_hour=friday_close,
        saturday_open_hour=saturday_open,
        saturday_close_hour=saturday_close,
        sunday_open_hour=sunday_open,
        sunday_close_hour=sunday_close,
    )

    db.add(availability)
    await db.commit()
    await db.refresh(availability)

    # Generate slots for next 7 days
    today = date.today()
    end_date = today + timedelta(days=7)
    duration = timedelta(hours=availability.duration)

    weekday_open_close = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    for day_offset in range((end_date - today).days + 1):
        current_date = today + timedelta(days=day_offset)
        weekday = current_date.weekday()
        open_hour, close_hour = weekday_open_close.get(weekday, (None, None))
        if not open_hour or not close_hour:
            continue

        current_time = datetime.combine(current_date, open_hour)
        close_time = datetime.combine(current_date, close_hour)

        while current_time + duration <= close_time:
            slot = RestaurantSlot(
                restaurant_id=restaurant_id,
                slot_date=current_date,
                start_time=current_time.time(),
                current_capacity=availability.capacity,
                duration=availability.duration,
            )
            db.add(slot)
            current_time += duration

    await db.commit()

    return RestaurantAvailabilityOut(
        restaurant_id=availability.restaurant_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )


@router.put(
    "/restaurants/{restaurant_id}/availability",
    response_model=RestaurantAvailabilityOut,
)
async def admin_update_restaurant_availability(
    restaurant_id: int,
    payload: RestaurantAvailabilityUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update availability configuration for a restaurant.
    """
    result = await db.execute(select(Restaurant).where(Restaurant.id == restaurant_id))
    restaurant = result.scalar_one_or_none()

    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurante no encontrado")

    result = await db.execute(
        select(RestaurantOpeningHours).where(RestaurantOpeningHours.restaurant_id == restaurant_id)
    )
    availability = result.scalar_one_or_none()

    if not availability:
        raise HTTPException(status_code=404, detail="Disponibilidad no encontrada. Use POST para crearla.")

    availability.capacity = payload.capacity
    availability.duration = payload.duration

    availability.monday_open_hour, availability.monday_close_hour = _day_schedule_to_time_fields(payload.monday)
    availability.tuesday_open_hour, availability.tuesday_close_hour = _day_schedule_to_time_fields(payload.tuesday)
    availability.wednesday_open_hour, availability.wednesday_close_hour = _day_schedule_to_time_fields(payload.wednesday)
    availability.thursday_open_hour, availability.thursday_close_hour = _day_schedule_to_time_fields(payload.thursday)
    availability.friday_open_hour, availability.friday_close_hour = _day_schedule_to_time_fields(payload.friday)
    availability.saturday_open_hour, availability.saturday_close_hour = _day_schedule_to_time_fields(payload.saturday)
    availability.sunday_open_hour, availability.sunday_close_hour = _day_schedule_to_time_fields(payload.sunday)

    await db.commit()
    await db.refresh(availability)

    # Delete existing future slots and regenerate
    await db.execute(
        delete(RestaurantSlot).where(RestaurantSlot.restaurant_id == restaurant_id, RestaurantSlot.slot_date >= date.today())
    )
    await db.commit()

    days_to_generate = 7
    duration_hours = payload.duration
    weekday_fields = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    today = date.today()
    for i in range(days_to_generate):
        current_date = today + timedelta(days=i)
        weekday = current_date.weekday()
        open_hour, close_hour = weekday_fields[weekday]

        if open_hour and close_hour:
            current_time = datetime.combine(current_date, open_hour)
            end_time = datetime.combine(current_date, close_hour)
            while current_time < end_time:
                db.add(RestaurantSlot(
                    restaurant_id=restaurant_id,
                    slot_date=current_date,
                    start_time=current_time.time(),
                    current_capacity=payload.capacity,
                    duration=payload.duration
                ))
                current_time += timedelta(hours=duration_hours)

    result = await db.execute(
        select(RestaurantReservation)
        .where(
            RestaurantReservation.restaurant_id == restaurant_id,
            RestaurantReservation.status == ReservationStatus.CONFIRMED
        )
        .order_by(asc(RestaurantReservation.reservation_date), asc(RestaurantReservation.reservation_time))
    )
    reservations = result.scalars().all()

    for reservation in reservations:
        if reservation.reservation_duration != availability.duration:
            continue

        slotsBase = await db.execute(
            select(RestaurantSlot).where(RestaurantSlot.slot_date == reservation.reservation_date)
        )
        slots = slotsBase.scalars().all()
        for slot in slots:
            if slot.start_time >= reservation.reservation_time:
                slot.current_capacity -= reservation.attendees
                break

    await db.commit()

    return RestaurantAvailabilityOut(
        restaurant_id=availability.restaurant_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )


# =====================
# Tours Agency Endpoints
# =====================

@router.post(
    "/owners/{owner_id}/tours-agencies",
    response_model=ToursAgencyOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_tours_agency(
    owner_id: int,
    payload: ToursAgencyCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a tours agency on behalf of an owner.
    """
    await _validate_owner_exists(db, owner_id)

    tours_agency = ToursAgency(
        owner_id=owner_id,
        description=payload.description,
        title=payload.title,
        contact_email=payload.contact_email,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    db.add(tours_agency)
    try:
        await db.commit()
        await db.refresh(tours_agency)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Error al crear la agencia de tours")

    return tours_agency


@router.put(
    "/tours-agencies/{tours_agency_id}",
    response_model=ToursAgencyOut,
)
async def admin_update_tours_agency(
    tours_agency_id: int,
    payload: ToursAgencyAttributes,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a tours agency.
    """
    result = await db.execute(select(ToursAgency).where(ToursAgency.id == tours_agency_id))
    tours_agency = result.scalar_one_or_none()

    if not tours_agency:
        raise HTTPException(status_code=404, detail="Agencia de tours no encontrada")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tours_agency, field, value)

    await db.commit()
    await db.refresh(tours_agency)
    return tours_agency


@router.put(
    "/tours-agencies/{tours_agency_id}/location",
    response_model=ToursAgencyLocationUpdate,
)
async def admin_update_tours_agency_location(
    tours_agency_id: int,
    payload: ToursAgencyLocationUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a tours agency's location.
    """
    result = await db.execute(select(ToursAgency).where(ToursAgency.id == tours_agency_id))
    tours_agency = result.scalar_one_or_none()

    if not tours_agency:
        raise HTTPException(status_code=404, detail="Agencia de tours no encontrada")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tours_agency, field, value)

    await db.commit()
    await db.refresh(tours_agency)
    return tours_agency


@router.post(
    "/tours-agencies/{tours_agency_id}/images",
    response_model=ToursAgencyImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_upload_tours_agency_image(
    tours_agency_id: int,
    file: UploadFile = File(...),
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Upload an image for a tours agency.
    """
    result = await db.execute(select(ToursAgency).where(ToursAgency.id == tours_agency_id))
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(status_code=404, detail="Agencia de tours no encontrada")

    count_result = await db.execute(
        select(func.count(ToursAgencyImage.id)).where(ToursAgencyImage.tours_agency_id == tours_agency_id)
    )
    image_count = count_result.scalar_one()

    if image_count >= MAX_IMAGES_PER_TOUR_AGENCY:
        raise HTTPException(
            status_code=400,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_TOUR_AGENCY} imágenes por agencia",
        )

    validate_image_file(file)

    try:
        image_url, file_size = await save_tour_agency_image_file(file, tours_agency_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")

    image = ToursAgencyImage(
        tours_agency_id=tours_agency_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return ToursAgencyImageUploadResponse(
        id=image.id,
        tours_agency_id=image.tours_agency_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.delete(
    "/tours-agencies/{tours_agency_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def admin_delete_tours_agency_image(
    tours_agency_id: int,
    image_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Delete an image from a tours agency.
    """
    result = await db.execute(select(ToursAgency).where(ToursAgency.id == tours_agency_id))
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(status_code=404, detail="Agencia de tours no encontrada")

    image_result = await db.execute(
        select(ToursAgencyImage).where(
            ToursAgencyImage.id == image_id,
            ToursAgencyImage.tours_agency_id == tours_agency_id,
        )
    )
    image = image_result.scalar_one_or_none()

    if not image:
        raise HTTPException(status_code=404, detail="Imagen no encontrada")

    delete_image_file(image.image_url)
    await db.delete(image)
    await db.commit()


# =====================
# Tour Endpoints
# =====================

@router.post(
    "/tours-agencies/{agency_id}/tours",
    response_model=TourOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_tour(
    agency_id: int,
    payload: TourIn,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create a tour for a tours agency.
    """
    result = await db.execute(select(ToursAgency).where(ToursAgency.id == agency_id))
    agency = result.scalar_one_or_none()

    if not agency:
        raise HTTPException(status_code=404, detail="Agencia de tours no encontrada")

    tour = Tour(
        agency_id=agency_id,
        title=payload.title,
        description=payload.description,
        price=payload.price,
        capacity=payload.capacity,
        country=payload.country,
        locality=payload.locality,
        place_id=payload.place_id,
        postal_code=payload.postal_code,
        additional_info=payload.additional_info,
        formatted_address=payload.formatted_address,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    db.add(tour)
    try:
        await db.commit()
        await db.refresh(tour)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Error al crear el tour")

    return tour


@router.put(
    "/tours/{tour_id}",
    response_model=TourOut,
)
async def admin_update_tour(
    tour_id: int,
    payload: TourAttributes,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update a tour.
    """
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(status_code=404, detail="Tour no encontrado")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(tour, field, value)

    await db.commit()
    await db.refresh(tour)
    return tour


@router.post(
    "/tours/{tour_id}/images",
    response_model=TourImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_upload_tour_image(
    tour_id: int,
    file: UploadFile = File(...),
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Upload an image for a tour.
    """
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(status_code=404, detail="Tour no encontrado")

    count_result = await db.execute(
        select(func.count(TourImage.id)).where(TourImage.tour_id == tour_id)
    )
    image_count = count_result.scalar_one()

    if image_count >= MAX_IMAGES_PER_TOUR:
        raise HTTPException(
            status_code=400,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_TOUR} imágenes por tour",
        )

    validate_image_file(file)

    try:
        image_url, file_size = await save_tour_image_file(file, tour_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar el archivo: {str(e)}")

    image = TourImage(
        tour_id=tour_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    return TourImageUploadResponse(
        id=image.id,
        tour_id=image.tour_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.delete(
    "/tours/{tour_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def admin_delete_tour_image(
    tour_id: int,
    image_id: int,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Delete an image from a tour.
    """
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(status_code=404, detail="Tour no encontrado")

    image_result = await db.execute(
        select(TourImage).where(
            TourImage.id == image_id,
            TourImage.tour_id == tour_id,
        )
    )
    image = image_result.scalar_one_or_none()

    if not image:
        raise HTTPException(status_code=404, detail="Imagen no encontrada")

    delete_image_file(image.image_url)
    await db.delete(image)
    await db.commit()


@router.post(
    "/tours/{tour_id}/availability",
    response_model=TourAvailabilityOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_tour_availability(
    tour_id: int,
    payload: TourAvailabilityCreate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Create availability configuration for a tour.
    """
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(status_code=404, detail="Tour no encontrado")

    result = await db.execute(select(TourOpeningHours).where(TourOpeningHours.tour_id == tour_id))
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="La disponibilidad ya existe para este tour. Use PUT para actualizar.")

    monday_open, monday_close = _day_schedule_to_time_fields(payload.monday)
    tuesday_open, tuesday_close = _day_schedule_to_time_fields(payload.tuesday)
    wednesday_open, wednesday_close = _day_schedule_to_time_fields(payload.wednesday)
    thursday_open, thursday_close = _day_schedule_to_time_fields(payload.thursday)
    friday_open, friday_close = _day_schedule_to_time_fields(payload.friday)
    saturday_open, saturday_close = _day_schedule_to_time_fields(payload.saturday)
    sunday_open, sunday_close = _day_schedule_to_time_fields(payload.sunday)

    availability = TourOpeningHours(
        tour_id=tour_id,
        capacity=payload.capacity,
        duration=payload.duration,
        monday_open_hour=monday_open,
        monday_close_hour=monday_close,
        tuesday_open_hour=tuesday_open,
        tuesday_close_hour=tuesday_close,
        wednesday_open_hour=wednesday_open,
        wednesday_close_hour=wednesday_close,
        thursday_open_hour=thursday_open,
        thursday_close_hour=thursday_close,
        friday_open_hour=friday_open,
        friday_close_hour=friday_close,
        saturday_open_hour=saturday_open,
        saturday_close_hour=saturday_close,
        sunday_open_hour=sunday_open,
        sunday_close_hour=sunday_close,
    )

    db.add(availability)
    await db.commit()
    await db.refresh(availability)

    # Generate slots for next 7 days
    days_ahead = 7
    today = datetime.now(timezone.utc).date()

    day_map = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    for i in range(days_ahead):
        current_date = today + timedelta(days=i)
        weekday = current_date.weekday()
        open_hour, close_hour = day_map[weekday]

        if open_hour and close_hour:
            current_time = datetime.combine(current_date, open_hour)
            close_time = datetime.combine(current_date, close_hour)

            while current_time < close_time:
                db.add(
                    TourSlot(
                        tour_id=tour_id,
                        slot_date=current_date,
                        start_time=current_time.time(),
                        current_capacity=availability.capacity,
                        duration=availability.duration,
                    )
                )
                current_time += timedelta(hours=availability.duration)

    await db.commit()

    return TourAvailabilityOut(
        tour_id=availability.tour_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )


@router.put(
    "/tours/{tour_id}/availability",
    response_model=TourAvailabilityOut,
)
async def admin_update_tour_availability(
    tour_id: int,
    payload: TourAvailabilityUpdate,
    admin: Admin = Depends(get_current_admin),
    db: AsyncSession = Depends(get_session),
):
    """
    Admin endpoint: Update availability configuration for a tour.
    """
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(status_code=404, detail="Tour no encontrado")

    result = await db.execute(select(TourOpeningHours).where(TourOpeningHours.tour_id == tour_id))
    availability = result.scalar_one_or_none()

    if not availability:
        raise HTTPException(status_code=404, detail="Disponibilidad no encontrada. Use POST para crearla.")

    availability.capacity = payload.capacity
    availability.duration = payload.duration

    availability.monday_open_hour, availability.monday_close_hour = _day_schedule_to_time_fields(payload.monday)
    availability.tuesday_open_hour, availability.tuesday_close_hour = _day_schedule_to_time_fields(payload.tuesday)
    availability.wednesday_open_hour, availability.wednesday_close_hour = _day_schedule_to_time_fields(payload.wednesday)
    availability.thursday_open_hour, availability.thursday_close_hour = _day_schedule_to_time_fields(payload.thursday)
    availability.friday_open_hour, availability.friday_close_hour = _day_schedule_to_time_fields(payload.friday)
    availability.saturday_open_hour, availability.saturday_close_hour = _day_schedule_to_time_fields(payload.saturday)
    availability.sunday_open_hour, availability.sunday_close_hour = _day_schedule_to_time_fields(payload.sunday)

    await db.commit()
    await db.refresh(availability)

    today = datetime.now(timezone.utc).date()

    await db.execute(
        delete(TourSlot).where(TourSlot.tour_id == tour_id, TourSlot.slot_date >= today)
    )

    days_ahead = 7
    day_map = {
        0: (availability.monday_open_hour, availability.monday_close_hour),
        1: (availability.tuesday_open_hour, availability.tuesday_close_hour),
        2: (availability.wednesday_open_hour, availability.wednesday_close_hour),
        3: (availability.thursday_open_hour, availability.thursday_close_hour),
        4: (availability.friday_open_hour, availability.friday_close_hour),
        5: (availability.saturday_open_hour, availability.saturday_close_hour),
        6: (availability.sunday_open_hour, availability.sunday_close_hour),
    }

    for i in range(days_ahead):
        current_date = today + timedelta(days=i)
        weekday = current_date.weekday()
        open_hour, close_hour = day_map[weekday]

        if open_hour and close_hour:
            current_time = datetime.combine(current_date, open_hour)
            close_time = datetime.combine(current_date, close_hour)

            while current_time < close_time:
                db.add(
                    TourSlot(
                        tour_id=tour_id,
                        slot_date=current_date,
                        start_time=current_time.time(),
                        current_capacity=availability.capacity,
                        duration=availability.duration,
                    )
                )
                current_time += timedelta(hours=availability.duration)

    result = await db.execute(
        select(TourReservation)
        .where(TourReservation.tour_id == tour_id, TourReservation.status == ReservationStatus.CONFIRMED)
        .order_by(asc(TourReservation.reservation_date), asc(TourReservation.reservation_time))
    )
    reservations = result.scalars().all()

    for reservation in reservations:
        if reservation.reservation_duration != availability.duration:
            continue

        slotsBase = await db.execute(select(TourSlot).where(TourSlot.slot_date == reservation.reservation_date))
        slots = slotsBase.scalars().all()
        for slot in slots:
            if slot.start_time >= reservation.reservation_time:
                slot.current_capacity -= reservation.attendees
                break

    await db.commit()

    return TourAvailabilityOut(
        tour_id=availability.tour_id,
        capacity=availability.capacity,
        duration=availability.duration,
        monday=_time_fields_to_day_schedule(availability.monday_open_hour, availability.monday_close_hour),
        tuesday=_time_fields_to_day_schedule(availability.tuesday_open_hour, availability.tuesday_close_hour),
        wednesday=_time_fields_to_day_schedule(availability.wednesday_open_hour, availability.wednesday_close_hour),
        thursday=_time_fields_to_day_schedule(availability.thursday_open_hour, availability.thursday_close_hour),
        friday=_time_fields_to_day_schedule(availability.friday_open_hour, availability.friday_close_hour),
        saturday=_time_fields_to_day_schedule(availability.saturday_open_hour, availability.saturday_close_hour),
        sunday=_time_fields_to_day_schedule(availability.sunday_open_hour, availability.sunday_close_hour),
    )
