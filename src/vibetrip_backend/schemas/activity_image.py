from datetime import datetime

from pydantic import BaseModel


class ActivityImageOut(BaseModel):
    """Schema for activity image output."""
    
    id: int
    activity_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    class Config:
        from_attributes = True


class ActivityImageUploadResponse(BaseModel):
    """Schema for image upload response."""
    
    id: int
    activity_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    message: str = "Imagen subida exitosamente"

    class Config:
        from_attributes = True
