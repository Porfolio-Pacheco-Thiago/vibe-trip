from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TourImageOut(BaseModel):
    """Schema for tour image output."""

    id: int
    tour_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TourImageUploadResponse(BaseModel):
    """Schema for image upload response."""

    id: int
    tour_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    message: str = "Imagen subida exitosamente"

    model_config = ConfigDict(from_attributes=True)
