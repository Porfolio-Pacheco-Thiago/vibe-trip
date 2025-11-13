from datetime import datetime

from pydantic import BaseModel


class ToursAgencyImageOut(BaseModel):
    """Schema for tours agency image output."""

    id: int
    tours_agency_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    class Config:
        from_attributes = True


class ToursAgencyImageUploadResponse(BaseModel):
    """Schema for image upload response."""

    id: int
    tours_agency_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    message: str = "Imagen subida exitosamente"

    class Config:
        from_attributes = True
