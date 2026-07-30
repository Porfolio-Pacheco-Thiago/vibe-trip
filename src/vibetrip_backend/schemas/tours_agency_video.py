from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ToursAgencyVideoOut(BaseModel):
    """Schema for tours agency video output."""

    id: int
    tours_agency_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ToursAgencyVideoUploadResponse(BaseModel):
    """Schema for video upload response."""

    id: int
    tours_agency_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    message: str = "Video subido exitosamente"

    model_config = ConfigDict(from_attributes=True)
