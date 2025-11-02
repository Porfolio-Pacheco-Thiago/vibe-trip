from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ActivityVideoOut(BaseModel):
    """Schema for activity video output."""
    
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    activity_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    created_at: datetime


class ActivityVideoUploadResponse(BaseModel):
    """Schema for video upload response."""
    
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    activity_id: int
    video_url: str
    original_filename: str
    file_size: int
    mime_type: str
    duration: int
    message: str = "Video subido exitosamente"
