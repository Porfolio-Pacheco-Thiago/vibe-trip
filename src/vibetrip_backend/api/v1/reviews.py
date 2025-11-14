from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

import vibetrip_backend.core.security as security
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.review_image import ReviewImage
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.review import ReviewCreate, ReviewOut, ReviewUpdate

router = APIRouter()


async def _update_restaurant_scores(db: AsyncSession, restaurant_id: int):
    """Update verified_score and total_score for a restaurant."""
    # Calculate verified score (reviews linked to reservations)
    verified_result = await db.execute(
        select(func.avg(Review.rating)).where(
            and_(
                Review.restaurant_id == restaurant_id,
                Review.restaurant_reservation_id.isnot(None),
            )
        )
    )
    verified_score = verified_result.scalar()
    
    # Calculate total score (all reviews)
    total_result = await db.execute(
        select(func.avg(Review.rating)).where(Review.restaurant_id == restaurant_id)
    )
    total_score = total_result.scalar()
    
    # Update restaurant
    restaurant_result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = restaurant_result.scalar_one()
    restaurant.verified_score = float(verified_score) if verified_score else None
    restaurant.total_score = float(total_score) if total_score else None
    restaurant.review_score = float(total_score) if total_score else None  # Keep review_score for backwards compatibility


async def _update_tour_scores(db: AsyncSession, tour_id: int):
    """Update verified_score and total_score for a tour."""
    from decimal import Decimal
    
    # Calculate verified score (reviews linked to reservations)
    verified_result = await db.execute(
        select(func.avg(Review.rating)).where(
            and_(
                Review.tour_id == tour_id,
                Review.tour_reservation_id.isnot(None),
            )
        )
    )
    verified_score = verified_result.scalar()
    
    # Calculate total score (all reviews)
    total_result = await db.execute(
        select(func.avg(Review.rating)).where(Review.tour_id == tour_id)
    )
    total_score = total_result.scalar()
    
    # Update tour
    tour_result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = tour_result.scalar_one()
    tour.verified_score = Decimal(str(verified_score)) if verified_score else None
    tour.total_score = Decimal(str(total_score)) if total_score else None
    tour.score = Decimal(str(total_score)) if total_score else None  # Keep score for backwards compatibility


async def _validate_restaurant_reservation(
    db: AsyncSession,
    reservation_id: int,
    tourist_id: int,
) -> RestaurantReservation:
    """Validate that a restaurant reservation exists and belongs to the tourist."""
    result = await db.execute(
        select(RestaurantReservation).where(
            RestaurantReservation.id == reservation_id
        )
    )
    reservation = result.scalar_one_or_none()
    
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reserva no encontrada",
        )
    
    if reservation.user_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para usar esta reserva",
        )
    
    # Check if reservation is in the past
    from datetime import datetime, date
    reservation_datetime = datetime.combine(
        reservation.reservation_date, reservation.reservation_time
    )
    if reservation_datetime >= datetime.now():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva debe estar en el pasado para poder reseñar",
        )
    
    # Check if a review already exists for this reservation
    existing_review = await db.execute(
        select(Review).where(
            Review.restaurant_reservation_id == reservation_id
        )
    )
    if existing_review.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una reseña para esta reserva",
        )
    
    return reservation


async def _validate_tour_reservation(
    db: AsyncSession,
    reservation_id: int,
    tourist_id: int,
) -> TourReservation:
    """Validate that a tour reservation exists and belongs to the tourist."""
    result = await db.execute(
        select(TourReservation).where(TourReservation.id == reservation_id)
    )
    reservation = result.scalar_one_or_none()
    
    if not reservation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reserva no encontrada",
        )
    
    if reservation.tourist_id != tourist_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para usar esta reserva",
        )
    
    # Check if reservation is in the past
    from datetime import datetime
    reservation_datetime = datetime.combine(
        reservation.reservation_date, reservation.reservation_time
    )
    if reservation_datetime >= datetime.now():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva debe estar en el pasado para poder reseñar",
        )
    
    # Check if a review already exists for this reservation
    existing_review = await db.execute(
        select(Review).where(Review.tour_reservation_id == reservation_id)
    )
    if existing_review.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una reseña para esta reserva",
        )
    
    return reservation


@router.post(
    "/restaurants/{restaurant_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_restaurant_review(
    restaurant_id: int,
    payload: ReviewCreate,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a new review for a restaurant.
    
    Only logged-in tourists can create reviews.
    Reviews can optionally be linked to a reservation for verification.
    """
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Validate reservation if provided
    reservation = None
    if payload.restaurant_reservation_id:
        reservation = await _validate_restaurant_reservation(
            db, payload.restaurant_reservation_id, current_tourist.id
        )
        
        # Ensure reservation is for this restaurant
        if reservation.restaurant_id != restaurant_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva no corresponde a este restaurante",
            )
    
    # Create review
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=current_tourist.id,
        restaurant_id=restaurant_id,
        restaurant_reservation_id=payload.restaurant_reservation_id,
    )
    
    db.add(review)
    await db.commit()
    await db.refresh(review)
    
    # Update restaurant scores
    await _update_restaurant_scores(db, restaurant_id)
    await db.commit()
    
    # Prepare response with is_verified field
    review_dict = {
        "id": review.id,
        "title": review.title,
        "description": review.description,
        "rating": review.rating,
        "tourist_id": review.tourist_id,
        "restaurant_id": review.restaurant_id,
        "tour_id": review.tour_id,
        "restaurant_reservation_id": review.restaurant_reservation_id,
        "tour_reservation_id": review.tour_reservation_id,
        "is_verified": review.restaurant_reservation_id is not None,
        "likes": review.likes,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
        "images": [],
    }
    
    return ReviewOut(**review_dict)


@router.post(
    "/tours/{tour_id}/reviews",
    response_model=ReviewOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_tour_review(
    tour_id: int,
    payload: ReviewCreate,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a new review for a tour.
    
    Only logged-in tourists can create reviews.
    Reviews can optionally be linked to a reservation for verification.
    """
    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )
    
    # Validate reservation if provided
    reservation = None
    if payload.tour_reservation_id:
        reservation = await _validate_tour_reservation(
            db, payload.tour_reservation_id, current_tourist.id
        )
        
        # Ensure reservation is for this tour
        if reservation.tour_id != tour_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La reserva no corresponde a este tour",
            )
    
    # Create review
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=current_tourist.id,
        tour_id=tour_id,
        tour_reservation_id=payload.tour_reservation_id,
    )
    
    db.add(review)
    await db.commit()
    await db.refresh(review)
    
    # Update tour scores
    await _update_tour_scores(db, tour_id)
    await db.commit()
    
    # Prepare response with is_verified field
    review_dict = {
        "id": review.id,
        "title": review.title,
        "description": review.description,
        "rating": review.rating,
        "tourist_id": review.tourist_id,
        "restaurant_id": review.restaurant_id,
        "tour_id": review.tour_id,
        "restaurant_reservation_id": review.restaurant_reservation_id,
        "tour_reservation_id": review.tour_reservation_id,
        "is_verified": review.tour_reservation_id is not None,
        "likes": review.likes,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
        "images": [],
    }
    
    return ReviewOut(**review_dict)


@router.get(
    "/restaurants/{restaurant_id}/reviews",
    response_model=List[ReviewOut],
)
async def list_restaurant_reviews(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """Get all reviews for a restaurant."""
    # Check if restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Get reviews
    result = await db.execute(
        select(Review).where(Review.restaurant_id == restaurant_id)
    )
    reviews = result.scalars().all()
    
    # Convert to response format with is_verified
    review_list = []
    for review in reviews:
        review_dict = {
            "id": review.id,
            "title": review.title,
            "description": review.description,
            "rating": review.rating,
            "tourist_id": review.tourist_id,
            "restaurant_id": review.restaurant_id,
            "tour_id": review.tour_id,
            "restaurant_reservation_id": review.restaurant_reservation_id,
            "tour_reservation_id": review.tour_reservation_id,
            "is_verified": review.restaurant_reservation_id is not None,
            "likes": review.likes,
            "created_at": review.created_at,
            "updated_at": review.updated_at,
            "images": [],
        }
        review_list.append(ReviewOut(**review_dict))
    
    return review_list


@router.get(
    "/tours/{tour_id}/reviews",
    response_model=List[ReviewOut],
)
async def list_tour_reviews(
    tour_id: int,
    db: AsyncSession = Depends(get_session),
):
    """Get all reviews for a tour."""
    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()
    
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )
    
    # Get reviews
    result = await db.execute(select(Review).where(Review.tour_id == tour_id))
    reviews = result.scalars().all()
    
    # Convert to response format with is_verified
    review_list = []
    for review in reviews:
        review_dict = {
            "id": review.id,
            "title": review.title,
            "description": review.description,
            "rating": review.rating,
            "tourist_id": review.tourist_id,
            "restaurant_id": review.restaurant_id,
            "tour_id": review.tour_id,
            "restaurant_reservation_id": review.restaurant_reservation_id,
            "tour_reservation_id": review.tour_reservation_id,
            "is_verified": review.tour_reservation_id is not None,
            "likes": review.likes,
            "created_at": review.created_at,
            "updated_at": review.updated_at,
            "images": [],
        }
        review_list.append(ReviewOut(**review_dict))
    
    return review_list


@router.put(
    "/reviews/{review_id}",
    response_model=ReviewOut,
)
async def update_review(
    review_id: int,
    payload: ReviewUpdate,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Update a review.
    
    Only the review author can update it, and only within 1 day of creation.
    """
    # Get review
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()
    
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )
    
    # Check ownership
    if review.tourist_id != current_tourist.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para editar esta reseña",
        )
    
    # Check if within 1 day of creation
    one_day_ago = datetime.now(timezone.utc) - timedelta(days=1)
    if review.created_at < one_day_ago.replace(tzinfo=None):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo se pueden editar reseñas con un día de antigüedad como máximo",
        )
    
    # Update fields
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(review, field, value)
    
    review.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    
    await db.commit()
    await db.refresh(review)
    
    # Update scores
    if review.restaurant_id:
        await _update_restaurant_scores(db, review.restaurant_id)
    if review.tour_id:
        await _update_tour_scores(db, review.tour_id)
    await db.commit()
    
    # Prepare response
    review_dict = {
        "id": review.id,
        "title": review.title,
        "description": review.description,
        "rating": review.rating,
        "tourist_id": review.tourist_id,
        "restaurant_id": review.restaurant_id,
        "tour_id": review.tour_id,
        "restaurant_reservation_id": review.restaurant_reservation_id,
        "tour_reservation_id": review.tour_reservation_id,
        "is_verified": (
            review.restaurant_reservation_id is not None
            or review.tour_reservation_id is not None
        ),
        "likes": review.likes,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
        "images": [],
    }
    
    return ReviewOut(**review_dict)
