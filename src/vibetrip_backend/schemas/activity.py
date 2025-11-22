from decimal import Decimal
from typing import Optional, Literal

from pydantic import BaseModel


class ActivityOut(BaseModel):
    """
    Unified schema for activities (tours and restaurants).

    This schema combines common fields from both tours and restaurants
    to provide a unified view of all available activities.
    """
    model_config = {"from_attributes": True}

    id: int
    type: Literal["tour", "restaurant"]  # Discriminator to identify the type
    title: str
    description: str
    price: Optional[Decimal] = None  # Tours have price, restaurants might not
    capacity: Optional[int] = None

    # Location information
    country: str
    locality: str
    place_id: str
    postal_code: str
    additional_info: str
    formatted_address: str
    latitude: float
    longitude: float

    # Review scores - using optional float for compatibility with both models
    score: Optional[float] = None
    verified_score: Optional[float] = None
    total_score: Optional[float] = None
    verified_reviews_count: int = 0
    unverified_reviews_count: int = 0
