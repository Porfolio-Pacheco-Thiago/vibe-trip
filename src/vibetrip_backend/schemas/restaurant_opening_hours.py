from datetime import time

from pydantic import BaseModel, Field, field_validator, ConfigDict


class DaySchedule(BaseModel):
    """Schedule for a single day of the week.
    
    Example:
        {
            "opening_hour": 9,
            "closing_hour": 18
        }
    """
    opening_hour: int = Field(..., ge=0, le=23, description="Opening hour (0-23, whole hours only)", examples=[9])
    closing_hour: int = Field(..., ge=0, le=23, description="Closing hour (0-23, whole hours only)", examples=[18])
    
    model_config = ConfigDict(from_attributes=True)

    @field_validator("closing_hour", mode="after")
    @classmethod
    def validate_closing_after_opening(cls, v: int, info) -> int:
        """Validate that closing hour is after opening hour."""
        opening = info.data.get("opening_hour")
        if opening is not None:
            if v <= opening:
                raise ValueError("Closing hour must be after opening hour")
        return v


# Schemas for availability management
class RestaurantAvailabilityBase(BaseModel):
    """Base schema for restaurant availability.
    
    Example:
        {
            "capacity": 50,
            "duration": 1,
            "monday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "tuesday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "wednesday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "thursday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "friday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "saturday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "sunday": {
                "opening_hour": 9,
                "closing_hour": 18
            }
        }
    """
    capacity: int = Field(..., gt=0, description="Capacity per slot (number of people)", examples=[50])
    duration: int = Field(..., gt=0, description="Duration of each slot in hours (whole hours)", examples=[1])
    monday: DaySchedule | None = None
    tuesday: DaySchedule | None = None
    wednesday: DaySchedule | None = None
    thursday: DaySchedule | None = None
    friday: DaySchedule | None = None
    saturday: DaySchedule | None = None
    sunday: DaySchedule | None = None


class RestaurantAvailabilityCreate(RestaurantAvailabilityBase):
    """Schema for creating restaurant availability."""
    pass


class RestaurantAvailabilityUpdate(RestaurantAvailabilityBase):
    """Schema for updating restaurant availability."""
    pass


class RestaurantAvailabilityOut(RestaurantAvailabilityBase):
    """Schema for restaurant availability response."""
    restaurant_id: int

    model_config = ConfigDict(from_attributes=True)


# Schemas for tour availability management (reusing DaySchedule)
class TourAvailabilityBase(BaseModel):
    """Base schema for tour availability.
    
    Example:
        {
            "capacity": 50,
            "duration": 1,
            "monday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "tuesday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "wednesday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "thursday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "friday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "saturday": {
                "opening_hour": 9,
                "closing_hour": 18
            },
            "sunday": {
                "opening_hour": 9,
                "closing_hour": 18
            }
        }
    """
    capacity: int = Field(..., gt=0, description="Capacity per slot (number of people)", examples=[50])
    duration: int = Field(..., gt=0, description="Duration of each slot in hours (whole hours)", examples=[1])
    monday: DaySchedule | None = None
    tuesday: DaySchedule | None = None
    wednesday: DaySchedule | None = None
    thursday: DaySchedule | None = None
    friday: DaySchedule | None = None
    saturday: DaySchedule | None = None
    sunday: DaySchedule | None = None


class TourAvailabilityCreate(TourAvailabilityBase):
    """Schema for creating tour availability."""
    pass


class TourAvailabilityUpdate(TourAvailabilityBase):
    """Schema for updating tour availability."""
    pass


class TourAvailabilityOut(TourAvailabilityBase):
    """Schema for tour availability response."""
    tour_id: int

    model_config = ConfigDict(from_attributes=True)
