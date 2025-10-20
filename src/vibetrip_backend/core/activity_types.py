from enum import Enum
from typing import List


class ActivityType(str, Enum):
    """Standardized activity types for the application."""

    ALOJAMIENTO = "alojamiento"  # Hotels, lodging, accommodation
    EXPERIENCIA = (
        "experiencia"  # Paid experiences like wine tasting, horse riding, tours
    )
    CULINARIO = "culinario"  # Restaurants, bars, culinary experiences


# Convenience constants for easy access
ACTIVITY_TYPES = ActivityType
VALID_ACTIVITY_TYPES = [activity_type.value for activity_type in ActivityType]


def is_valid_activity_type(activity_type: str) -> bool:
    """Check if an activity type string is valid."""
    return activity_type in VALID_ACTIVITY_TYPES


def get_all_activity_types() -> List[str]:
    """Get all valid activity type strings."""
    return VALID_ACTIVITY_TYPES.copy()
