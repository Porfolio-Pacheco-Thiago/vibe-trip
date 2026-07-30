from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TourVideoOut(BaseModel):
    """Schema for tour video output."""

    id: int
    tour_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TourVideoUploadResponse(BaseModel):
    """Schema for video upload response."""

    id: int
    tour_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    message: str = "Video subido exitosamente"

    model_config = ConfigDict(from_attributes=True)
