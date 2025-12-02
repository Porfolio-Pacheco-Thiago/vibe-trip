from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class ReviewImageOut(BaseModel):
    id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReviewResponseCreate(BaseModel):
    text: str = Field(..., min_length=1)

    @field_validator("text")
    @classmethod
    def validate_not_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Response text cannot be empty or only whitespace")
        return v.strip()


class ReviewResponseOut(BaseModel):
    id: int
    review_id: int
    owner_id: int
    text: str
    published_at: datetime

    class Config:
        from_attributes = True


class ReviewCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=10000)
    rating: int = Field(..., ge=1, le=5)
    restaurant_reservation_id: Optional[int] = None
    tour_reservation_id: Optional[int] = None

    @field_validator("title", "description")
    @classmethod
    def validate_not_empty(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Field cannot be empty or only whitespace")
        return v.strip()

    @model_validator(mode="after")
    def check_reservation_ids(self) -> "ReviewCreate":
        if self.restaurant_reservation_id and self.tour_reservation_id:
            raise ValueError(
                "Review cannot be linked to both restaurant and tour reservations"
            )
        return self


class ReviewUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, min_length=1, max_length=10000)
    rating: Optional[int] = Field(None, ge=1, le=5)
    # Note: is_verified is computed, cannot be manually set

    @field_validator("title", "description")
    @classmethod
    def validate_not_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if not v or not v.strip():
                raise ValueError("Field cannot be empty or only whitespace")
            return v.strip()
        return v


class ReviewOut(BaseModel):
    id: int
    title: str
    description: str
    rating: int
    tourist_id: int
    user_name: Optional[str] = None  # Name of the user who created the review
    restaurant_id: Optional[int] = None
    tour_id: Optional[int] = None
    restaurant_reservation_id: Optional[int] = None
    tour_reservation_id: Optional[int] = None
    is_verified: bool = False
    likes: Optional[int] = Field(
        None, deprecated=True, description="Deprecated, use likes_count"
    )
    likes_count: int = 0  # Total number of likes
    user_liked: bool = False  # Whether the current user liked this review
    like_id: Optional[int] = None  # ID of the like if user has liked the review
    created_at: datetime
    updated_at: Optional[datetime] = None
    images: List[ReviewImageOut] = []
    response: Optional[ReviewResponseOut] = None

    model_config = ConfigDict(from_attributes=True)


class ReviewSummary(BaseModel):
    """Summary statistics for reviews.

    Note: Only verified reviews count towards the average rating.
    Verified reviews require a completed reservation confirmed by the owner.
    """

    verified_average_rating: Optional[float] = Field(
        None,
        description="Average rating from verified reviews only (this is the official rating)",
    )
    unverified_average_rating: Optional[float] = Field(
        None, description="Average rating from unverified reviews only (for reference)"
    )
    verified_reviews_count: int = Field(
        0, description="Total number of verified reviews"
    )
    unverified_reviews_count: int = Field(
        0, description="Total number of unverified reviews"
    )
    total_reviews_count: int = Field(0, description="Total number of all reviews")

    model_config = ConfigDict(from_attributes=True)


class TopLikedReviewOut(BaseModel):
    title: str
    body: str
    likes: int
    rating: int
    tourist_first_name: str
    tourist_last_name: str
    tourist_email: str
    restaurant: Optional["RestaurantOut"] = None
    tour: Optional["TourOut"] = None

    model_config = ConfigDict(from_attributes=True)


# Resolve forward references
def _resolve_forward_refs():
    """Resolve forward references to avoid circular imports."""
    from vibetrip_backend.schemas.restaurant import RestaurantOut
    from vibetrip_backend.schemas.tour import TourOut

    TopLikedReviewOut.model_rebuild()


_resolve_forward_refs()
