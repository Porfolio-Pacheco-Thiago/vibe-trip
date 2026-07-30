import logging
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from enum import Enum
from typing import List, Optional

from fastapi import (APIRouter, Depends, File, HTTPException, Query,
                     UploadFile, status)
from sqlalchemy import and_, desc, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

import vibetrip_backend.core.security as security
from vibetrip_backend.core.storage import (MAX_IMAGES_PER_REVIEW,
                                           save_review_image_file,
                                           validate_image_file)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.notification import (NotificationType,
                                                  RelatedEntityType, UserType)
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_reservation import \
    RestaurantReservation
from vibetrip_backend.models.review import Review
from vibetrip_backend.models.review_image import ReviewImage
from vibetrip_backend.models.review_like import ReviewLike
from vibetrip_backend.models.review_response import ReviewResponse
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.tourist import Tourist
from vibetrip_backend.schemas.review import (ExperienceInfo, ReviewCreate,
                                             ReviewImageOut, ReviewOut,
                                             ReviewResponseCreate,
                                             ReviewResponseOut, ReviewSummary,
                                             ReviewUpdate, TopLikedReviewOut)
from vibetrip_backend.services.notification_service import NotificationService

router = APIRouter()

# Set up logger for this module
logger = logging.getLogger(__name__)


def _reservation_datetime_passed(reservation_date_col, reservation_time_col):
    """
    Create a cross-database compatible expression to check if a reservation datetime has passed.

    Works with both SQLite (tests) and PostgreSQL (production).

    Args:
        reservation_date_col: SQLAlchemy column for reservation date
        reservation_time_col: SQLAlchemy column for reservation time

    Returns:
        SQLAlchemy expression that evaluates to True if the reservation datetime has passed
    """
    # For cross-database compatibility, we compare date and time separately:
    # 1. If the date is before today, reservation has passed
    # 2. If the date is today AND the time has passed, reservation has passed
    return or_(
        reservation_date_col < func.current_date(),
        and_(
            reservation_date_col == func.current_date(),
            reservation_time_col < func.current_time()
        )
    )


def _compute_is_verified(review: Review) -> bool:
    """
    Compute if a review should be verified based on reservation conditions.

    A review is verified when ALL of the following conditions are met:
    1. It has a linked reservation
    2. The reservation date has passed
    3. The reservation has been confirmed by the owner (verificated = True)

    Reviews without a linked reservation are always non-verified.

    Args:
        review: The Review object to check.

    Returns:
        bool: True if the review is verified, False otherwise.
    """
    if review.restaurant_reservation:
        reservation = review.restaurant_reservation
        reservation_datetime = datetime.combine(
            reservation.reservation_date,
            reservation.reservation_time,
            tzinfo=timezone.utc
        )
        # Verified only if: date passed AND owner confirmed attendance
        return (
            reservation_datetime < datetime.now(timezone.utc)
            and reservation.verificated
        )
    elif review.tour_reservation:
        reservation = review.tour_reservation
        reservation_datetime = datetime.combine(
            reservation.reservation_date,
            reservation.reservation_time,
            tzinfo=timezone.utc
        )
        # Verified only if: date passed AND owner confirmed attendance
        return (
            reservation_datetime < datetime.now(timezone.utc)
            and reservation.verificated
        )

    # Reviews without a reservation are considered non-verified
    return False


class SortBy(str, Enum):
    """Valid sort fields for reviews."""
    rating = "rating"
    created_at = "created_at"
    likes = "likes"


class SortOrder(str, Enum):
    """Valid sort orders."""
    asc = "asc"
    desc = "desc"


async def _review_to_dict(review: Review, db: AsyncSession, current_tourist_id: Optional[int] = None) -> dict:
    """Convert Review model to dictionary for response."""
    # Get likes count from the denormalized column
    likes_count = review.likes
    
    # Check if current user liked the review using preloaded relationship if available
    user_liked = False
    like_id = None
    if current_tourist_id:
        if hasattr(review, 'review_likes'):
            # Use preloaded review_likes to avoid N+1 query
            for like in review.review_likes:
                if like.tourist_id == current_tourist_id:
                    user_liked = True
                    like_id = like.id
                    break
        else:
            # Fallback to querying if not preloaded
            like_result = await db.execute(
                select(ReviewLike).where(
                    and_(
                        ReviewLike.review_id == review.id,
                        ReviewLike.tourist_id == current_tourist_id
                    )
                )
            )
            like = like_result.scalar_one_or_none()
            if like:
                user_liked = True
                like_id = like.id
    
    # Get user name - need to load the tourist relationship
    user_name = None
    if hasattr(review, 'tourist') and review.tourist:
        user_name = review.tourist.email  # Using email as name for now
    
    # Get images
    images = [ReviewImageOut.model_validate(img) for img in review.images]

    # Compute verification status
    is_verified = _compute_is_verified(review)

    # Get response if it exists
    # Use inspect to avoid triggering lazy loads
    from sqlalchemy import inspect as sqla_inspect
    response = None
    insp = sqla_inspect(review)
    # Check if 'response' attribute is loaded (not in unloaded set)
    if 'response' not in insp.unloaded and review.response is not None:
        # Manually construct to avoid triggering lazy loads
        response = ReviewResponseOut(
            id=review.response.id,
            review_id=review.response.review_id,
            owner_id=review.response.owner_id,
            text=review.response.text,
            published_at=review.response.published_at,
        )

    return {
        "id": review.id,
        "title": review.title,
        "description": review.description,
        "rating": review.rating,
        "tourist_id": review.tourist_id,
        "user_name": user_name,
        "restaurant_id": review.restaurant_id,
        "tour_id": review.tour_id,
        "restaurant_reservation_id": review.restaurant_reservation_id,
        "tour_reservation_id": review.tour_reservation_id,
        "is_verified": is_verified,
        "likes": likes_count,  # Keep for backwards compatibility
        "likes_count": likes_count,
        "user_liked": user_liked,
        "like_id": like_id,
        "created_at": review.created_at,
        "updated_at": review.updated_at,
        "images": images,
        "response": response,
    }


async def _update_restaurant_scores(
    db: AsyncSession,
    restaurant_id: int,
    review: Optional[Review] = None,
    action: str = "create",
):
    """Update verified_score, total_score, and review counts for a restaurant."""
    # Get restaurant
    restaurant_result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = restaurant_result.scalar_one()

    # Always recalculate counts and scores from scratch by checking reservation dates
    # This ensures accuracy when reviews transition from unverified to verified

    # Calculate verified score and count (where reservation date has passed AND owner confirmed)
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
            ),
            RestaurantReservation.verificated == True
        )
    )
    verified_score, verified_count = verified_result.one()

    # Calculate total score and count
    total_result = await db.execute(
        select(
            func.avg(Review.rating),
            func.count(Review.id)
        ).where(Review.restaurant_id == restaurant_id)
    )
    total_score, total_count = total_result.one()

    # Update counts
    restaurant.verified_reviews_count = verified_count or 0
    restaurant.unverified_reviews_count = (total_count or 0) - (verified_count or 0)

    # Update scores
    restaurant.verified_score = float(verified_score) if verified_score else None
    restaurant.total_score = float(total_score) if total_score else None
    restaurant.review_score = (
        float(total_score) if total_score else None
    )  # Backwards compatibility



async def _update_tour_scores(
    db: AsyncSession, tour_id: int, review: Optional[Review] = None, action: str = "create"
):
    """Update verified_score, total_score, and review counts for a tour."""
    # Get tour
    tour_result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = tour_result.scalar_one()

    # Always recalculate counts and scores from scratch by checking reservation dates
    # This ensures accuracy when reviews transition from unverified to verified

    # Calculate verified score and count (where reservation date has passed AND owner confirmed)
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
            ),
            TourReservation.verificated == True
        )
    )
    verified_score, verified_count = verified_result.one()

    # Calculate total score and count
    total_result = await db.execute(
        select(
            func.avg(Review.rating),
            func.count(Review.id)
        ).where(Review.tour_id == tour_id)
    )
    total_score, total_count = total_result.one()

    # Update counts
    tour.verified_reviews_count = verified_count or 0
    tour.unverified_reviews_count = (total_count or 0) - (verified_count or 0)

    # Update scores
    tour.verified_score = Decimal(str(verified_score)) if verified_score else None
    tour.total_score = Decimal(str(total_score)) if total_score else None
    tour.score = Decimal(str(total_score)) if total_score else None  # Backwards compatibility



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

    if not reservation.verificated:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva no está verificada",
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

    if not reservation.verificated:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La reserva no está verificada",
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

    Requirements:
    - Must be a logged-in tourist
    - Reservation is optional but recommended
    - Reviews with a linked reservation are verified if:
      1. The reservation date has passed
      2. The owner has confirmed attendance (verificated = True)
    - Reviews without a linked reservation are always non-verified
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

    # Validate tour reservation should not be provided for restaurant reviews
    if payload.tour_reservation_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede usar una reserva de tour para una reseña de restaurante",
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

    # Create review (is_verified will be computed dynamically based on reservation date)
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=current_tourist.id,
        restaurant_id=restaurant_id,
        restaurant_reservation_id=payload.restaurant_reservation_id,
    )
    
    db.add(review)
    
    try:
        await db.flush()  # Make review.id available
        await _update_restaurant_scores(db, restaurant_id, review=review, action="create")
        
        # Award gamification points if review is linked to a verified reservation
        if reservation and reservation.verificated:
            # Query tourist from database to ensure we're working with the session instance
            result = await db.execute(select(Tourist).where(Tourist.id == current_tourist.id))
            tourist = result.scalar_one()
            if tourist.gamification_points is None:
                tourist.gamification_points = 0
            tourist.gamification_points += 100
        
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        error_msg = str(e.orig) if hasattr(e, 'orig') else str(e)
        if "FOREIGN KEY constraint failed" in error_msg or "foreign key constraint" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La reserva especificada no existe",
            )
        elif "UNIQUE constraint failed" in error_msg or "unique constraint" in error_msg.lower():
            # Only one review per reservation is allowed
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe una reseña para esta reserva",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear la reseña. Verifica los datos proporcionados.",
        )
    
    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(selectinload(Review.tourist), selectinload(Review.images), selectinload(Review.review_likes))
    )
    review = result.scalar_one()
    
    # Create notification for restaurant owner about new review
    try:
        notification_service = NotificationService(db)
        await notification_service.create_notification(
            user_id=restaurant.owner_id,
            user_type=UserType.ESTABLISHMENT_OWNER,
            notification_type=NotificationType.REVIEW_RECEIVED,
            title="Nueva reseña",
            message=f"Has recibido una nueva reseña en {restaurant.title}",
            related_entity_id=review.id,
            related_entity_type=RelatedEntityType.REVIEW,
        )
        await db.commit()
        logger.info(f"Created review notification for restaurant owner {restaurant.owner_id}")
    except Exception as e:
        logger.warning(f"Failed to create restaurant review notification: {e}")
    
    return ReviewOut(**await _review_to_dict(review, db, current_tourist.id))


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

    Requirements:
    - Must be a logged-in tourist
    - Reservation is optional but recommended
    - Reviews with a linked reservation are verified if:
      1. The reservation date has passed
      2. The owner has confirmed attendance (verificated = True)
    - Reviews without a linked reservation are always non-verified
    """
    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    # Validate restaurant reservation should not be provided for tour reviews
    if payload.restaurant_reservation_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede usar una reserva de restaurante para una reseña de tour",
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

    # Create review (is_verified will be computed dynamically based on reservation date)
    review = Review(
        title=payload.title,
        description=payload.description,
        rating=payload.rating,
        tourist_id=current_tourist.id,
        tour_id=tour_id,
        tour_reservation_id=payload.tour_reservation_id,
    )
    
    db.add(review)
    
    try:
        await db.flush()  # Make review.id available if needed
        await _update_tour_scores(db, tour_id, review=review, action="create")
        
        # Award gamification points if review is linked to a verified reservation
        if reservation and reservation.verificated:
            # Query tourist from database to ensure we're working with the session instance
            result = await db.execute(select(Tourist).where(Tourist.id == current_tourist.id))
            tourist = result.scalar_one()
            if tourist.gamification_points is None:
                tourist.gamification_points = 0
            tourist.gamification_points += 100
        
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        error_msg = str(e.orig) if hasattr(e, 'orig') else str(e)
        if "FOREIGN KEY constraint failed" in error_msg or "foreign key constraint" in error_msg.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="La reserva especificada no existe",
            )
        elif "UNIQUE constraint failed" in error_msg or "unique constraint" in error_msg.lower():
            # Only one review per reservation is allowed
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe una reseña para esta reserva",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error al crear la reseña. Verifica los datos proporcionados.",
        )
    
    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(selectinload(Review.tourist), selectinload(Review.images), selectinload(Review.review_likes))
    )
    review = result.scalar_one()
    
    # Create notification for tour owner about new review
    # Get tour's agency to find the owner
    from vibetrip_backend.models.tours_agency import ToursAgency
    agency_result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tour.agency_id)
    )
    tour_agency = agency_result.scalar_one_or_none()
    
    if tour_agency:
        try:
            notification_service = NotificationService(db)
            await notification_service.create_notification(
                user_id=tour_agency.owner_id,
                user_type=UserType.ESTABLISHMENT_OWNER,
                notification_type=NotificationType.REVIEW_RECEIVED,
                title="Nueva reseña",
                message=f"Has recibido una nueva reseña en {tour.title}",
                related_entity_id=review.id,
                related_entity_type=RelatedEntityType.REVIEW,
            )
            await db.commit()
            logger.info(f"Created review notification for tour owner {tour_agency.owner_id}")
        except Exception as e:
            logger.warning(f"Failed to create tour review notification: {e}")
    
    return ReviewOut(**await _review_to_dict(review, db, current_tourist.id))


@router.get(
    "/restaurants/{restaurant_id}/reviews",
    response_model=List[ReviewOut],
)
async def list_restaurant_reviews(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
    current_tourist: Optional[Tourist] = Depends(security.get_current_tourist_optional),
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(10, ge=1, le=100, description="Results per page"),
    sort_by: Optional[SortBy] = Query(None, description="Sort by: 'rating', 'created_at', 'likes'"),
    order: SortOrder = Query(SortOrder.desc, description="Sort order: 'asc' or 'desc'"),
    min_rating: Optional[int] = Query(None, ge=1, le=5, description="Filter by minimum rating"),
    verified_only: Optional[bool] = Query(None, description="Filter verified reviews only"),
    from_date: Optional[datetime] = Query(None, description="Filter reviews created on or after this date (ISO 8601 format)"),
    to_date: Optional[datetime] = Query(None, description="Filter reviews created on or before this date (ISO 8601 format). If from_date==to_date, returns reviews from that specific date"),
):
    """
    Get reviews for a restaurant with pagination, sorting, and filtering.
    
    - **page**: Page number (default: 1)
    - **per_page**: Results per page (default: 10, max: 100)
    - **sort_by**: Sort by 'rating', 'created_at', or 'likes' (default: most recent)
    - **order**: Sort order 'asc' or 'desc' (default: desc)
    - **min_rating**: Filter by minimum rating (1-5)
    - **verified_only**: Show only verified reviews (linked to reservations)
    - **from_date**: Filter reviews created on or after this date (ISO 8601 format)
    - **to_date**: Filter reviews created on or before this date (ISO 8601 format). If from_date==to_date, returns reviews from that specific date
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
    
    # Build query with eager loading to avoid N+1 queries
    # Always load restaurant_reservation for is_verified calculation
    query = select(Review).where(Review.restaurant_id == restaurant_id).options(
        selectinload(Review.tourist),
        selectinload(Review.images),
        selectinload(Review.review_likes),
        selectinload(Review.restaurant_reservation),
        selectinload(Review.response)
    )

    # Apply filters
    if min_rating is not None:
        query = query.where(Review.rating >= min_rating)

    # Apply date range filter
    if from_date is not None or to_date is not None:
        # Check if from_date and to_date are the same date (for single-day filtering)
        same_date = (from_date is not None and to_date is not None and 
                    from_date.date() == to_date.date())
        
        if same_date:
            # For same date, filter for the entire day (start of day to end of day)
            filter_from_date = from_date
            if filter_from_date.tzinfo is None:
                filter_from_date = filter_from_date.replace(tzinfo=timezone.utc)
            filter_to_date = to_date
            if filter_to_date.tzinfo is None:
                filter_to_date = filter_to_date.replace(tzinfo=timezone.utc)
            
            start_of_day = filter_from_date.replace(hour=0, minute=0, second=0, microsecond=0)
            end_of_day = filter_to_date.replace(hour=23, minute=59, second=59, microsecond=999999)
            query = query.where(Review.created_at >= start_of_day, Review.created_at <= end_of_day)
        else:
            # For date range, apply from_date and to_date separately
            if from_date is not None:
                filter_from_date = from_date
                if filter_from_date.tzinfo is None:
                    filter_from_date = filter_from_date.replace(tzinfo=timezone.utc)
                query = query.where(Review.created_at >= filter_from_date)
            
            if to_date is not None:
                filter_to_date = to_date
                if filter_to_date.tzinfo is None:
                    filter_to_date = filter_to_date.replace(tzinfo=timezone.utc)
                query = query.where(Review.created_at <= filter_to_date)

    if verified_only:
        # Filter for verified reviews (where reservation date has passed AND owner confirmed)
        query = query.join(Review.restaurant_reservation).where(
            _reservation_datetime_passed(
                RestaurantReservation.reservation_date,
                RestaurantReservation.reservation_time
            ),
            RestaurantReservation.verificated == True
        )
    
    # Apply sorting
    if sort_by == SortBy.rating:
        query = query.order_by(desc(Review.rating) if order == SortOrder.desc else Review.rating)
    elif sort_by == SortBy.likes:
        # Use the denormalized likes field for performance
        query = query.order_by(desc(Review.likes) if order == SortOrder.desc else Review.likes)
    else:  # Default to created_at
        query = query.order_by(desc(Review.created_at) if order == SortOrder.desc else Review.created_at)
    
    # Apply pagination
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)
    
    # Get reviews
    result = await db.execute(query)
    reviews = result.scalars().all()
    
    # Convert to response
    current_tourist_id = current_tourist.id if current_tourist else None
    return [ReviewOut(**await _review_to_dict(review, db, current_tourist_id)) for review in reviews]


@router.get(
    "/reviews/top-liked",
    response_model=List[TopLikedReviewOut],
)
async def get_top_liked_reviews(
    db: AsyncSession = Depends(get_session),
):
    """
    Get the top 3 most liked reviews (all time) with minimal review and author info.
    """
    query = (
        select(Review)
        .options(
            selectinload(Review.tourist),
            selectinload(Review.restaurant),
            selectinload(Review.tour).selectinload(Tour.agency),
        )
        .order_by(desc(Review.likes), desc(Review.created_at))
        .limit(3)
    )

    result = await db.execute(query)
    reviews = result.scalars().all()

    top_reviews: List[TopLikedReviewOut] = []
    for review in reviews:
        tourist = review.tourist
        if not tourist:
            # Tourist should always be present; skip gracefully if missing
            continue
        # Extract restaurant info if present
        restaurant_info = None
        if review.restaurant:
            restaurant_info = ExperienceInfo(
                id=review.restaurant.id,
                owner_id=review.restaurant.owner_id,
                title=review.restaurant.title,
            )
        
        # Extract tour info if present
        tour_info = None
        if review.tour:
            # Get owner_id from agency if agency exists
            owner_id = review.tour.agency.owner_id if review.tour.agency else None
            if owner_id is not None:
                tour_info = ExperienceInfo(
                    id=review.tour.id,
                    owner_id=owner_id,
                    title=review.tour.title,
                )
        
        top_reviews.append(
            TopLikedReviewOut(
                restaurant=restaurant_info,
                tour=tour_info,
                title=review.title,
                body=review.description,
                likes=review.likes or 0,
                rating=review.rating or 0,
                tourist_first_name=tourist.first_name,
                tourist_last_name=tourist.last_name,
                tourist_email=tourist.email,
            )
        )

    return top_reviews


@router.get(
    "/tours/{tour_id}/reviews",
    response_model=List[ReviewOut],
)
async def list_tour_reviews(
    tour_id: int,
    db: AsyncSession = Depends(get_session),
    current_tourist: Optional[Tourist] = Depends(security.get_current_tourist_optional),
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(10, ge=1, le=100, description="Results per page"),
    sort_by: Optional[SortBy] = Query(None, description="Sort by: 'rating', 'created_at', 'likes'"),
    order: SortOrder = Query(SortOrder.desc, description="Sort order: 'asc' or 'desc'"),
    min_rating: Optional[int] = Query(None, ge=1, le=5, description="Filter by minimum rating"),
    verified_only: Optional[bool] = Query(None, description="Filter verified reviews only"),
    from_date: Optional[datetime] = Query(None, description="Filter reviews created on or after this date (ISO 8601 format)"),
    to_date: Optional[datetime] = Query(None, description="Filter reviews created on or before this date (ISO 8601 format). If from_date==to_date, returns reviews from that specific date"),
):
    """
    Get reviews for a tour with pagination, sorting, and filtering.

    - **page**: Page number (default: 1)
    - **per_page**: Results per page (default: 10, max: 100)
    - **sort_by**: Sort by 'rating', 'created_at', or 'likes' (default: most recent)
    - **order**: Sort order 'asc' or 'desc' (default: desc)
    - **min_rating**: Filter by minimum rating (1-5)
    - **verified_only**: Show only verified reviews (linked to reservations)
    - **from_date**: Filter reviews created on or after this date (ISO 8601 format)
    - **to_date**: Filter reviews created on or before this date (ISO 8601 format). If from_date==to_date, returns reviews from that specific date
    """
    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    # Build query with eager loading to avoid N+1 queries
    # Always load tour_reservation for is_verified calculation
    query = select(Review).where(Review.tour_id == tour_id).options(
        selectinload(Review.tourist),
        selectinload(Review.images),
        selectinload(Review.review_likes),
        selectinload(Review.tour_reservation),
        selectinload(Review.response)
    )

    # Apply filters
    if min_rating is not None:
        query = query.where(Review.rating >= min_rating)

    # Apply date range filter
    if from_date is not None or to_date is not None:
        # Check if from_date and to_date are the same date (for single-day filtering)
        same_date = (from_date is not None and to_date is not None and 
                    from_date.date() == to_date.date())
        
        if same_date:
            # For same date, filter for the entire day (start of day to end of day)
            filter_from_date = from_date
            if filter_from_date.tzinfo is None:
                filter_from_date = filter_from_date.replace(tzinfo=timezone.utc)
            filter_to_date = to_date
            if filter_to_date.tzinfo is None:
                filter_to_date = filter_to_date.replace(tzinfo=timezone.utc)
            
            start_of_day = filter_from_date.replace(hour=0, minute=0, second=0, microsecond=0)
            end_of_day = filter_to_date.replace(hour=23, minute=59, second=59, microsecond=999999)
            query = query.where(Review.created_at >= start_of_day, Review.created_at <= end_of_day)
        else:
            # For date range, apply from_date and to_date separately
            if from_date is not None:
                filter_from_date = from_date
                if filter_from_date.tzinfo is None:
                    filter_from_date = filter_from_date.replace(tzinfo=timezone.utc)
                query = query.where(Review.created_at >= filter_from_date)
            
            if to_date is not None:
                filter_to_date = to_date
                if filter_to_date.tzinfo is None:
                    filter_to_date = filter_to_date.replace(tzinfo=timezone.utc)
                query = query.where(Review.created_at <= filter_to_date)

    if verified_only:
        # Filter for verified reviews (where reservation date has passed AND owner confirmed)
        query = query.join(Review.tour_reservation).where(
            _reservation_datetime_passed(
                TourReservation.reservation_date,
                TourReservation.reservation_time
            ),
            TourReservation.verificated == True
        )

    # Apply sorting
    if sort_by == SortBy.rating:
        query = query.order_by(desc(Review.rating) if order == SortOrder.desc else Review.rating)
    elif sort_by == SortBy.likes:
        # Use the denormalized likes field for performance
        query = query.order_by(desc(Review.likes) if order == SortOrder.desc else Review.likes)
    else:  # Default to created_at
        query = query.order_by(desc(Review.created_at) if order == SortOrder.desc else Review.created_at)

    # Apply pagination
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)

    # Get reviews
    result = await db.execute(query)
    reviews = result.scalars().all()

    # Convert to response
    current_tourist_id = current_tourist.id if current_tourist else None
    return [ReviewOut(**await _review_to_dict(review, db, current_tourist_id)) for review in reviews]


@router.get(
    "/restaurants/{restaurant_id}/reviews/summary",
    response_model=ReviewSummary,
)
async def get_restaurant_reviews_summary(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get summary statistics for restaurant reviews.

    Returns aggregated metrics including:
    - Average rating from verified reviews
    - Average rating from all reviews
    - Counts of verified and unverified reviews

    This endpoint is optimized for performance by calculating statistics
    on the database side rather than fetching all reviews.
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

    # Calculate verified average rating and count (where reservation date has passed AND owner confirmed)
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
            ),
            RestaurantReservation.verificated == True
        )
    )
    verified_avg, verified_count = verified_result.one()

    # Calculate total count
    total_result = await db.execute(
        select(func.count(Review.id)).where(Review.restaurant_id == restaurant_id)
    )
    total_count = total_result.scalar_one()

    # Calculate unverified average rating (reviews without verified reservations)
    # This includes: reviews without reservations + reviews with unconfirmed reservations + reviews with future reservations
    unverified_result = await db.execute(
        select(func.avg(Review.rating))
        .select_from(Review)
        .outerjoin(Review.restaurant_reservation)
        .where(
            Review.restaurant_id == restaurant_id,
            or_(
                # Reviews without a reservation
                Review.restaurant_reservation_id.is_(None),
                # Reviews with reservation that hasn't passed
                ~_reservation_datetime_passed(
                    RestaurantReservation.reservation_date,
                    RestaurantReservation.reservation_time
                ),
                # Reviews with reservation not confirmed by owner
                RestaurantReservation.verificated == False
            )
        )
    )
    unverified_avg = unverified_result.scalar_one()

    return ReviewSummary(
        verified_average_rating=float(verified_avg) if verified_avg else None,
        unverified_average_rating=float(unverified_avg) if unverified_avg else None,
        verified_reviews_count=verified_count or 0,
        unverified_reviews_count=(total_count or 0) - (verified_count or 0),
        total_reviews_count=total_count or 0,
    )


@router.get(
    "/tours/{tour_id}/reviews/summary",
    response_model=ReviewSummary,
)
async def get_tour_reviews_summary(
    tour_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Get summary statistics for tour reviews.

    Returns aggregated metrics including:
    - Average rating from verified reviews
    - Average rating from all reviews
    - Counts of verified and unverified reviews

    This endpoint is optimized for performance by calculating statistics
    on the database side rather than fetching all reviews.
    """
    # Check if tour exists
    result = await db.execute(select(Tour).where(Tour.id == tour_id))
    tour = result.scalar_one_or_none()

    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )

    # Calculate verified average rating and count (where reservation date has passed AND owner confirmed)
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
            ),
            TourReservation.verificated == True
        )
    )
    verified_avg, verified_count = verified_result.one()

    # Calculate total count
    total_result = await db.execute(
        select(func.count(Review.id)).where(Review.tour_id == tour_id)
    )
    total_count = total_result.scalar_one()

    # Calculate unverified average rating (reviews without verified reservations)
    # This includes: reviews without reservations + reviews with unconfirmed reservations + reviews with future reservations
    unverified_result = await db.execute(
        select(func.avg(Review.rating))
        .select_from(Review)
        .outerjoin(Review.tour_reservation)
        .where(
            Review.tour_id == tour_id,
            or_(
                # Reviews without a reservation
                Review.tour_reservation_id.is_(None),
                # Reviews with reservation that hasn't passed
                ~_reservation_datetime_passed(
                    TourReservation.reservation_date,
                    TourReservation.reservation_time
                ),
                # Reviews with reservation not confirmed by owner
                TourReservation.verificated == False
            )
        )
    )
    unverified_avg = unverified_result.scalar_one()

    return ReviewSummary(
        verified_average_rating=float(verified_avg) if verified_avg else None,
        unverified_average_rating=float(unverified_avg) if unverified_avg else None,
        verified_reviews_count=verified_count or 0,
        unverified_reviews_count=(total_count or 0) - (verified_count or 0),
        total_reviews_count=total_count or 0,
    )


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
    # Get review
    result = await db.execute(
        select(Review).options(selectinload(Review.images)).where(Review.id == review_id)
    )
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
    review_created_at = review.created_at.replace(tzinfo=timezone.utc) if review.created_at.tzinfo is None else review.created_at
    if review_created_at < one_day_ago:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo se pueden editar reseñas con un día de antigüedad como máximo",
        )
    
    # Update fields
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(review, field, value)
    
    review.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    
    # Update scores
    if review.restaurant_id:
        await _update_restaurant_scores(db, review.restaurant_id)
    if review.tour_id:
        await _update_tour_scores(db, review.tour_id)
    await db.commit()
    
    # Reload review with relationships
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(selectinload(Review.tourist), selectinload(Review.images), selectinload(Review.review_likes))
    )
    review = result.scalar_one()
    
    return ReviewOut(**await _review_to_dict(review, db, current_tourist.id))


@router.delete("/reviews/{review_id}", status_code=status.HTTP_200_OK)
async def delete_review(
    review_id: int,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a review.
    
    Only the author of the review can delete it.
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
            detail="No tienes permiso para eliminar esta reseña",
        )

    # Capture establishment IDs before deletion
    restaurant_id = review.restaurant_id
    tour_id = review.tour_id

    # Delete the review
    await db.delete(review)
    await db.flush()

    # Update scores - scores are recalculated from scratch so no review info needed
    if restaurant_id:
        await _update_restaurant_scores(db, restaurant_id, review=None, action="delete")
    if tour_id:
        await _update_tour_scores(db, tour_id, review=None, action="delete")
    
    await db.commit()

    return {"message": "Reseña eliminada exitosamente"}


@router.post("/reviews/{review_id}/images", response_model=ReviewOut)
async def upload_review_images(
    review_id: int,
    files: List[UploadFile] = File(...),
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload images for a review.
    """
    result = await db.execute(
        select(Review).options(selectinload(Review.images)).where(Review.id == review_id)
    )
    review = result.scalar_one_or_none()

    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Reseña no encontrada"
        )

    if review.tourist_id != current_tourist.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para agregar imágenes a esta reseña",
        )

    if len(review.images) + len(files) > MAX_IMAGES_PER_REVIEW:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"No se pueden subir más de {MAX_IMAGES_PER_REVIEW} imágenes por reseña",
        )

    for file in files:
        validate_image_file(file)
        image_url, file_size = await save_review_image_file(file, review.id)
        review_image = ReviewImage(
            review_id=review.id,
            image_url=image_url,
            original_filename=file.filename,
            file_size=file_size,
            mime_type=file.content_type,
        )
        db.add(review_image)

    await db.commit()
    
    # Expire the review to clear cached relationships, then reload with fresh data
    await db.refresh(review)
    result = await db.execute(
        select(Review)
        .where(Review.id == review.id)
        .options(selectinload(Review.tourist), selectinload(Review.images), selectinload(Review.review_likes))
    )
    review = result.scalar_one()
    
    return ReviewOut(**await _review_to_dict(review, db, current_tourist.id))


@router.post(
    "/reviews/{review_id}/like",
    status_code=status.HTTP_200_OK,
)
async def like_review(
    review_id: int,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Like a review. If already liked, returns the existing like.
    """
    # Check if review exists
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()
    
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )
    
    # Check if already liked
    existing_like_result = await db.execute(
        select(ReviewLike).where(
            and_(
                ReviewLike.review_id == review_id,
                ReviewLike.tourist_id == current_tourist.id
            )
        )
    )
    existing_like = existing_like_result.scalar_one_or_none()
    
    if existing_like:
        return {"message": "Ya has dado like a esta reseña", "like_id": existing_like.id}
    
    # Create like
    like = ReviewLike(
        review_id=review_id,
        tourist_id=current_tourist.id,
    )
    db.add(like)
    
    try:
        # Update likes count atomically to prevent race conditions
        await db.execute(
            Review.__table__.update()
            .where(Review.id == review_id)
            .values(likes=Review.likes + 1)
        )
        
        await db.commit()
        await db.refresh(like)
        
        return {"message": "Like agregado exitosamente", "like_id": like.id}
    except IntegrityError:
        # Race condition: like was created by another request between check and insert
        await db.rollback()
        # Get the existing like
        existing_like_result = await db.execute(
            select(ReviewLike).where(
                and_(
                    ReviewLike.review_id == review_id,
                    ReviewLike.tourist_id == current_tourist.id
                )
            )
        )
        existing_like = existing_like_result.scalar_one_or_none()
        if existing_like:
            return {"message": "Ya has dado like a esta reseña", "like_id": existing_like.id}
        # If still not found, re-raise the error
        raise


@router.delete(
    "/reviews/{review_id}/like",
    status_code=status.HTTP_200_OK,
)
async def unlike_review(
    review_id: int,
    current_tourist: Tourist = Depends(security.get_current_tourist),
    db: AsyncSession = Depends(get_session),
):
    """
    Remove like from a review.
    """
    # Check if review exists
    result = await db.execute(select(Review).where(Review.id == review_id))
    review = result.scalar_one_or_none()
    
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )
    
    # Find the like
    like_result = await db.execute(
        select(ReviewLike).where(
            and_(
                ReviewLike.review_id == review_id,
                ReviewLike.tourist_id == current_tourist.id
            )
        )
    )
    like = like_result.scalar_one_or_none()
    
    if not like:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No has dado like a esta reseña",
        )
    
    # Remove like
    await db.delete(like)
    
    # Update likes count in review atomically
    await db.execute(
        Review.__table__.update()
        .where(Review.id == review_id)
        .where(Review.likes > 0)
        .values(likes=Review.likes - 1)
    )
    
    await db.commit()
    
    return {"message": "Like removido exitosamente"}


@router.post(
    "/reviews/{review_id}/response",
    response_model=ReviewResponseOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_review_response(
    review_id: int,
    payload: ReviewResponseCreate,
    current_owner: Owner = Depends(security.get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Create a response to a review.
    
    Requirements:
    - Must be a logged-in owner
    - Review must exist
    - Owner must own the restaurant or tour being reviewed
    - Review must not already have a response
    """
    # Get review with relationships to check ownership
    result = await db.execute(
        select(Review)
        .where(Review.id == review_id)
        .options(
            selectinload(Review.restaurant),
            selectinload(Review.tour).selectinload(Tour.agency),
            selectinload(Review.response)
        )
    )
    review = result.scalar_one_or_none()
    
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reseña no encontrada",
        )
        
    # Check if response already exists
    if review.response:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esta reseña ya tiene una respuesta",
        )
        
    # Verify ownership and get establishment name for notification
    is_owner = False
    establishment_name = ""
    if review.restaurant_id:
        # Check if owner owns the restaurant
        if review.restaurant and review.restaurant.owner_id == current_owner.id:
            is_owner = True
            establishment_name = review.restaurant.title or "el restaurante"
    elif review.tour_id:
        # Check if owner owns the tour agency
        if review.tour and review.tour.agency and review.tour.agency.owner_id == current_owner.id:
            is_owner = True
            establishment_name = review.tour.title or "el tour"
            
    if not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para responder a esta reseña",
        )
        
    # Create response
    response = ReviewResponse(
        review_id=review_id,
        owner_id=current_owner.id,
        text=payload.text,
    )
    
    db.add(response)
    
    try:
        await db.commit()
        await db.refresh(response)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Esta reseña ya tiene una respuesta",
        )
    
    # Create notification for the tourist who wrote the review
    # NOTE: This is intentionally done in a separate transaction after the response commit.
    # This ensures:
    # 1. The review response is persisted even if notification creation fails
    # 2. Notification failures don't rollback the main operation
    # 3. The user gets their response regardless of notification system issues
    try:
        notification_service = NotificationService(db)
        await notification_service.create_notification(
            user_id=review.tourist_id,
            user_type=UserType.TOURIST,
            notification_type=NotificationType.REVIEW_RESPONSE,
            title="Respuesta a tu reseña",
            message=f"{establishment_name} ha respondido a tu reseña",
            related_entity_id=review.id,
            related_entity_type=RelatedEntityType.REVIEW,
        )
        await db.commit()
        logger.info(f"Notification created for tourist {review.tourist_id} about review response")
    except Exception as e:
        # Log the error but don't fail the response creation
        logger.warning(f"Failed to create notification for review response: {e}")
    
    return response
