from datetime import datetime

from pydantic import BaseModel


class RestaurantVideoOut(BaseModel):
    """Schema for establishment video output."""

    id: int
    restaurant_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    created_at: datetime

    class Config:
        from_attributes = True


class RestaurantVideoUploadResponse(BaseModel):
    """Schema for video upload response."""

    id: int
    restaurant_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    message: str = "Video subido exitosamente"

    class Config:
        from_attributes = True
