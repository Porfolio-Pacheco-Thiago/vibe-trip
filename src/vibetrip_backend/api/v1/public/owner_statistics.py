"""API endpoints for restaurant image management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select, asc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from vibetrip_backend.db.session import get_session
from vibetrip_backend.api.v1.public.reviews import _reservation_datetime_passed
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.schemas.restaurant_resevations import RestaurantReservationOut, ReservationStatus
from vibetrip_backend.schemas.tour_reservations import TourReservationBaseOut, ReservationStatus
from vibetrip_backend.schemas.statistics import ReservationOut, CancelledAndConfirmedByEstablishment, MaxReservationHour, MeanReservationsForDay, BestReviewedEstablishment, DailyAtendees

import vibetrip_backend.core.security as security
from vibetrip_backend.core.security import get_current_owner

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)

from vibetrip_backend.schemas.owner import (
    LocationUpdate,
    OwnerAttributes,
    OwnerCreate,
    OwnerOut,
    ProfilePictureInfo,
)

async def get_restaurant_reservations(
    restaurant_id: int,
    current_owner_id: int,
    reservationStatus: ReservationStatus,
    db: AsyncSession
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
            if restaurant.owner_id != current_owner_id:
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
                    RestaurantReservation.status == reservationStatus,
                )
                .order_by(
                    asc(RestaurantReservation.reservation_date),
                    asc(RestaurantReservation.reservation_time),
                )
            )

            list_reservations = reservations.scalars().all()
            

            # Return reservations directly using the model
            reservations = []    
            for reservation in list_reservations:
                reservationOut = ReservationOut(
                    id = reservation.id,
                    reservation_date = reservation.reservation_date,
                    reservation_time = reservation.reservation_time,
                    reservation_duration = reservation.reservation_duration,
                    attendees = reservation.attendees,
                    status = reservation.status,
                    cancelled_at = reservation.cancelled_at
                )
                reservations.append(reservationOut)
            
            return reservations

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error retrieving reservation: {str(e)}"
        )

async def get_tour_price(
    tour_id: int,
    current_owner_id: int,
    db: AsyncSession
):
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Tour no encontrado"
        )

    return tour.price

async def get_tour_reservations(
    tour_id: int,
    current_owner_id: int,
    reservationStatus: ReservationStatus,
    db: AsyncSession
):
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
        if tour_agency.owner_id != current_owner_id:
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
                TourReservation.status == reservationStatus,
            )
            .order_by(
                asc(TourReservation.reservation_date),
                asc(TourReservation.reservation_time),
            )
        )

        list_reservations = result.scalars().all()


        # Return reservations directly using model_validate
        reservations = []    
        for reservation in list_reservations:
            reservationOut = ReservationOut(
                id = reservation.id,
                reservation_date = reservation.reservation_date,
                reservation_duration = reservation.reservation_duration,
                reservation_time = reservation.reservation_time,
                attendees = reservation.attendees,
                status = reservation.status,
                cancelled_at = reservation.cancelled_at
            )
            reservations.append(reservationOut)

        return reservations

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=500, detail=f"Error al obtener reservas: {str(e)}"
        )

async def get_agency_tours(
    agency_id: int,
    db: AsyncSession
):
    
    result = await db.execute(
        select(Tour).where(Tour.agency_id == agency_id)
    )

    tours = result.scalars().all()
    return tours

async def get_agency_reservations(
    agency_id: int,
    current_owner_id: int,
    reservationStatus: ReservationStatus,
    db: AsyncSession
):
    tours = await get_agency_tours(agency_id, db)
    
    reservations = []
    for tour in tours:
        tour_reservations = await get_tour_reservations(tour.id, current_owner_id, reservationStatus,db)
        reservations.extend(tour_reservations)
    
    return reservations

async def get_owner_agencies(
    owner_id: int,
    current_owner_id: int,
    db: AsyncSession
):
    
    if owner_id != current_owner_id:
        raise HTTPException(
            status_code=403,
            detail="No tienes permiso para ver estas agencias."
        )

    owner = await db.scalar(select(Owner).where(Owner.id == owner_id))
    if not owner:
        raise HTTPException(
            status_code=404,
            detail="Owner no encontrado."
        )

    result = await db.execute(
        select(ToursAgency).where(ToursAgency.owner_id == owner_id)
    )
    return result.scalars().all()

async def get_owner_restaurants(
    owner_id: int,
    current_owner_id: int,
    db: AsyncSession
):
    
    if owner_id != current_owner_id:
        raise HTTPException(
            status_code=403,
            detail="No tienes permiso para ver estos restaurantes."
        )

    owner = await db.scalar(select(Owner).where(Owner.id == owner_id))
    if not owner:
        raise HTTPException(
            status_code=404,
            detail="Owner no encontrado."
        )

    result = await db.execute(
        select(Restaurant).where(Restaurant.owner_id == owner_id)
    )
    return result.scalars().all()

async def get_owner_reservations(
    owner_id: int,
    current_owner_id: int,
    reservationStatus: ReservationStatus,
    db: AsyncSession
):
    if owner_id != current_owner_id:
        raise HTTPException(403, "No autorizado")    

    all_reservations: List[ReservationOut] = []

    restaurants = await get_owner_restaurants(owner_id, current_owner_id, db)
    for restaurant in restaurants:
        reservations = await get_restaurant_reservations(restaurant.id, current_owner_id, reservationStatus,db)
        all_reservations.extend(reservations)
    
    agencies = await get_owner_agencies(owner_id, current_owner_id, db)
    for agency in agencies:
        reservations = await get_agency_reservations(agency.id, current_owner_id, reservationStatus,db)
        all_reservations.extend(reservations)
    
    return all_reservations

async def get_tour_mean_review(
    tour_id: int,
    db: AsyncSession
):
    verified_result = await db.execute(
        select(
            func.avg(Review.rating),
            func.count(Review.id)
        )
        .select_from(Review)
        .join(Review.tour_reservation)
        .where(
            Review.tour_id == tour_id,
            _reservation_datetime_passed(
                TourReservation.reservation_date,
                TourReservation.reservation_time
            )
        )
    )
    verified_avg, _= verified_result.one()
    return verified_avg

async def get_mean_review_agency(
    agency_id: int,
    db: AsyncSession
):
    puntuaciones = []
    tours = await get_agency_tours(agency_id, db)
    for tour in tours:
        puntuaciones.append(await get_tour_mean_review(tour.id, db))
    
    if not puntuaciones:
        return None
    
    # Filter out None values before computing mean
    valid_puntuaciones = [p for p in puntuaciones if p is not None]
    if not valid_puntuaciones:
        return None
    
    return sum(valid_puntuaciones) / len(valid_puntuaciones)
    
async def get_mean_review_restaurant(
    restaurant_id: id,
    db: AsyncSession
):
    verified_result = await db.execute(
        select(
            func.avg(Review.rating),
            func.count(Review.id)
        )
        .select_from(Review)
        .join(Review.restaurant_reservation)
        .where(
            Review.restaurant_id == restaurant_id,
            _reservation_datetime_passed(
                RestaurantReservation.reservation_date,
                RestaurantReservation.reservation_time
            )
        )
    )
    verified_avg, _= verified_result.one() 
    return verified_avg

    
router = APIRouter()



@router.get(
    "statistics/{owner_id}/total_agencies",
    response_model=int,
    summary="Get number of agencies",
)
async def get_agencies_number(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    agencies = await get_owner_agencies(owner_id, current_owner.id,db)

    if not agencies:
        return 0
    else:
        return len(agencies)
    

@router.get(
    "statistics/{owner_id}/total_restaurants",
    response_model=int,
    summary="Get number of restaurants",
)
async def get_restaurants_number(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    restaurants = await get_owner_restaurants(owner_id, current_owner.id, db)

    print(restaurants)
    if not restaurants:
        return 0
    else:
        return len(restaurants)
    
@router.get(
    "statistics/{owner_id}/total_reservations",
    response_model=int,
    summary="Get number of reservations",
)
async def get_reservations_number(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    print(reservations)
    if not reservations:
        return 0
    else:
        return len(reservations)
    


@router.get(
    "statistics/{owner_id}/total_atendees",
    response_model=int,
    summary="Get number of attendees",
)
async def get_atendees_number(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    atendees = 0
    for reservation in reservations:
        atendees += reservation.attendees

    return atendees

@router.get(
    "statistics/{owner_id}/cancelled_reservation_rate",
    response_model=float,
    summary="Cancelled reservation rate",
)
async def get_cancelled_reservation_rate(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
): 
    
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    cancelled_reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CANCELLED,db)
    
    if not reservations or not cancelled_reservations:
        return 0
    else:
        return len(cancelled_reservations)/(len(reservations)+len(cancelled_reservations))
    

@router.get(
    "statistics/{owner_id}/cancelled_and_confirmed_by_establishment",
    response_model= List[CancelledAndConfirmedByEstablishment],
    summary="Cancelled and confirmed_by_establishment",
)
async def get_cancelled_and_confirmed_reservations_by_establishment(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
): 
    list: CancelledAndConfirmedByEstablishment = []
    
    restaurants = await get_owner_restaurants(owner_id, current_owner.id, db)
    for restaurant in restaurants:
        reservations = await get_restaurant_reservations(restaurant.id, current_owner.id, ReservationStatus.CONFIRMED,db)
        cancelled_reservations = await get_restaurant_reservations(restaurant.id, current_owner.id, ReservationStatus.CANCELLED,db)
        
        item = CancelledAndConfirmedByEstablishment(
            establishment = restaurant.title,
            confirmed = len(reservations),
            cancelled = len(cancelled_reservations)
        )
        list.append(item)
    
    agencies = await get_owner_agencies(owner_id, current_owner.id, db)
    for agency in agencies:
        reservations = await get_agency_reservations(agency.id, current_owner.id, ReservationStatus.CONFIRMED,db)
        cancelled_reservations = await get_agency_reservations(agency.id, current_owner.id, ReservationStatus.CANCELLED,db)
        
        item = CancelledAndConfirmedByEstablishment(
            establishment = restaurant.title,
            confirmed = len(reservations),
            cancelled = len(cancelled_reservations)
        )
        list.append(item)
    
    return list


@router.get(
    "statistics/{owner_id}/max_reserved_hour",
    response_model= MaxReservationHour,
    summary="Most reserved hour",
)
async def get_max_reserved_hour(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    dict = {}
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    for reservation in reservations:
        if reservation.reservation_time.hour in dict.keys():
            dict[reservation.reservation_time.hour] = dict[reservation.reservation_time.hour] + 1
        else:
            dict[reservation.reservation_time.hour] = 1
    max = ["",0]

    for hour in dict.keys():
        if dict[hour] > max[1]:
            max[0] = hour
            max[1] = dict[hour]
    
    response = MaxReservationHour(hour = int(max[0]), reservations = max[1])

    return response

@router.get(
    "statistics/{owner_id}/daily_mean_reservations",
    response_model= MeanReservationsForDay,
    summary="Daily mean reservations",
)
async def get_daily_mean_reservations(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    dict = {}
    days = 0
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    for reservation in reservations:
        if reservation.reservation_date not in dict.keys():
            dict[reservation.reservation_date] = ""
            days = days + 1
    
    if days == 0:
        return MeanReservationsForDay(mean = 0, total_days= 0)
    
    return MeanReservationsForDay(mean = len(reservations)/days, total_days = days)

@router.get(
    "statistics/{owner_id}/mean_reviews_punctuation",
    response_model= float,
    summary="Mean reviews Punctuation",
)
async def get_daily_mean_reservations(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    puntuaciones = []
    agencies = await get_owner_agencies(owner_id, current_owner.id,db)
    for agency in agencies:
        puntuaciones.append(await get_mean_review_agency(agency.id, db))

    restaurants = await get_owner_restaurants(owner_id,current_owner.id, db)
    for restaurant in restaurants:
        puntuaciones.append(await get_mean_review_restaurant(restaurant.id, db))

    if not puntuaciones:
        return 0
    
    suma = 0.0
    puntuados = 0
    for puntuacion in puntuaciones:
        if puntuacion:
            suma += puntuacion
            puntuados += 1
    
    if puntuados == 0:
        return 0
    return suma/puntuados
    
  
@router.get(
    "statistics/{owner_id}/max_establishment_punctuation",
    response_model= BestReviewedEstablishment,
    summary="Max establishment Punctuation",
)
async def get_max_establishment_punctuation(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    puntuaciones = []
    agencies = await get_owner_agencies(owner_id, current_owner.id,db)
    for agency in agencies:
        puntuaciones.append([agency.title ,await get_mean_review_agency(agency.id, db)])

    restaurants = await get_owner_restaurants(owner_id,current_owner.id, db)
    for restaurant in restaurants:
        puntuaciones.append([restaurant.title, await get_mean_review_restaurant(restaurant.id, db)])

    if not puntuaciones:
        return 0
    
    max = ["",0.0]
    for puntuacion in puntuaciones:
        if puntuacion[1]:
            if puntuacion[1] > max[1]:
                max = [puntuacion[0], puntuacion[1]]

    return BestReviewedEstablishment(name = max[0], mean = max[1])


@router.get(
    "statistics/{owner_id}/punctuation_by_establishment",
    response_model= List[BestReviewedEstablishment],
    summary="Punctuation by establishment",
)
async def get_max_establishment_punctuation(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    puntuaciones = []
    agencies = await get_owner_agencies(owner_id, current_owner.id,db)
    for agency in agencies:
        puntuaciones.append(
            BestReviewedEstablishment(name = agency.title,  mean = await get_mean_review_agency(agency.id, db))
        )

    restaurants = await get_owner_restaurants(owner_id,current_owner.id, db)
    for restaurant in restaurants:
        puntuaciones.append(
            BestReviewedEstablishment(name = restaurant.title, mean = await get_mean_review_restaurant(restaurant.id, db))
        )
    
    return puntuaciones


@router.get(
    "statistics/{owner_id}/daily_atendees",
    response_model= List[DailyAtendees],
    summary="Daily atendees",
)
async def get_daily_attendees(
    owner_id: int,
    db: AsyncSession = Depends(get_session),
    current_owner: Owner = Depends(security.get_current_owner)
):
    dict = {}
    reservations = await get_owner_reservations(owner_id, current_owner.id, ReservationStatus.CONFIRMED,db)
    for reservation in reservations:
        if reservation.reservation_date not in dict.keys():
            dict[reservation.reservation_date] = reservation.attendees
        else: 
            dict[reservation.reservation_date] = dict[reservation.reservation_date] + reservation.attendees
    
    list = []
    for key in dict.keys():
        list.append(DailyAtendees(day= key, atendees= dict[key]))

    ordered_list = sorted(list, key=lambda r: r.day)
    return ordered_list
    