"""File storage utilities for handling image uploads."""

import os
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile

# Configuration for file storage
UPLOAD_DIR = Path("uploads/establishments")
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGES_PER_ESTABLISHMENT = 20
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg", 
    "image/png",
    "image/webp",
    "image/gif",
}


def ensure_upload_dir():
    """Ensure the upload directory exists."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def validate_image_file(file: UploadFile) -> None:
    """
    Validate uploaded image file.
    
    Args:
        file: The uploaded file to validate
        
    Raises:
        HTTPException: If validation fails
    """
    # Check MIME type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Tipo de archivo no permitido. Tipos permitidos: {', '.join(ALLOWED_MIME_TYPES)}"
        )


async def save_upload_file(file: UploadFile, establishment_id: int) -> Tuple[str, int]:
    """
    Save uploaded file to disk.
    
    Args:
        file: The uploaded file to save
        establishment_id: ID of the establishment
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    ensure_upload_dir()
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    # Validate file size
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo es demasiado grande. Tamaño máximo: {MAX_FILE_SIZE / 1024 / 1024:.1f} MB"
        )
    
    # Generate unique filename
    file_extension = Path(file.filename or "image.jpg").suffix
    unique_filename = f"{establishment_id}_{uuid.uuid4()}{file_extension}"
    file_path = UPLOAD_DIR / unique_filename
    
    # Save file
    try:
        with open(file_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar el archivo: {str(e)}"
        )
    
    # Return the path as string and file size
    return str(file_path), file_size


def delete_image_file(image_url: str) -> None:
    """
    Delete image file from disk.
    
    Args:
        image_url: Path to the image file
    """
    try:
        file_path = Path(image_url)
        if file_path.exists():
            file_path.unlink()
    except Exception:
        # Silently ignore deletion errors
        pass
