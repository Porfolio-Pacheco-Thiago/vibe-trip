from datetime import datetime

from pydantic import BaseModel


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

    class Config:
        from_attributes = True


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

    class Config:
        from_attributes = True
