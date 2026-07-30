from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ToursAgencyImageOut(BaseModel):
    """Schema for tours agency image output."""

    id: int
    tours_agency_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ToursAgencyImageUploadResponse(BaseModel):
    """Schema for image upload response."""

    id: int
    tours_agency_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    message: str = "Imagen subida exitosamente"

    model_config = ConfigDict(from_attributes=True)
