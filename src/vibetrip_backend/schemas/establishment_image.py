from datetime import datetime

from pydantic import BaseModel


class EstablishmentImageOut(BaseModel):
    """Schema for establishment image output."""
    
    id: int
    establishment_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    created_at: datetime

    class Config:
        from_attributes = True


class EstablishmentImageUploadResponse(BaseModel):
    """Schema for image upload response."""
    
    id: int
    establishment_id: int
    image_url: str
    original_filename: str
    file_size: int
    mime_type: str
    message: str = "Imagen subida exitosamente"

    class Config:
        from_attributes = True
