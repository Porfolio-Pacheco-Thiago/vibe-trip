"""File storage utilities for handling image uploads."""

import os
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile

# Configuration for file storage
RESTAURANT_UPLOAD_DIR = Path("uploads/restaurants")
TOUR_AGENCY_UPLOAD_DIR = Path("uploads/tour_agencies")
TOUR_UPLOAD_DIR = Path("uploads/tours")
OWNER_UPLOAD_DIR = Path("uploads/owners")
REVIEW_UPLOAD_DIR = Path("uploads/reviews")
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGES_PER_RESTAURANT = 20
MAX_IMAGES_PER_TOUR_AGENCY = 20
MAX_IMAGES_PER_TOUR = 20
MAX_IMAGES_PER_REVIEW = 5
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg", 
    "image/png",
    "image/webp",
    "image/gif",
}

# Video configuration
MAX_VIDEO_FILE_SIZE = 100 * 1024 * 1024  # 100 MB
MAX_VIDEOS_PER_RESTAURANT = 10
MAX_VIDEOS_PER_TOUR_AGENCY = 10
MAX_VIDEOS_PER_TOUR = 10
MAX_VIDEO_DURATION = 120  # 120 seconds (2 minutes)
ALLOWED_VIDEO_MIME_TYPES = {
    "video/mp4",
    "video/mpeg",
    "video/quicktime",  # .mov
    "video/x-msvideo",  # .avi
    "video/webm",
}

# Constants for duration estimation fallback
MB_TO_BYTES = 1024 * 1024
ESTIMATED_SECONDS_PER_MB = 10  # Rough estimate for moderate quality video

# PDF configuration
MAX_PDF_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_PDF_MIME_TYPES = {
    "application/pdf",
}


def ensure_restaurant_upload_dir():
    """Ensure the restaurant upload directory exists."""
    RESTAURANT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def ensure_tour_agency_upload_dir():
    """Ensure the tour agency upload directory exists."""
    TOUR_AGENCY_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def ensure_tour_upload_dir():
    """Ensure the tour upload directory exists."""
    TOUR_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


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


async def _save_upload_file_internal(
    file: UploadFile, 
    entity_id: int, 
    upload_dir: Path
) -> Tuple[str, int]:
    """
    Internal helper to save uploaded file to disk.
    
    Args:
        file: The uploaded file to save
        entity_id: ID of the entity (restaurant, tour_agency, or tour)
        upload_dir: Directory to save the file in
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    # Ensure upload directory exists
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    # Validate file size
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo es demasiado grande. Tamaño máximo: {MAX_FILE_SIZE / 1024 / 1024:.1f} MB"
        )
    
    # Generate unique filename with sanitized extension
    # Security: Extract and validate file extension to prevent path injection
    # Only alphanumeric extensions are allowed (no path separators or special chars)
    file_extension = ""
    if file.filename:
        # Get extension and ensure it's safe (no path separators)
        ext = Path(file.filename).suffix.lower()
        # Only allow one dot followed by alphanumeric characters (no nested dots)
        if ext and ext.startswith('.') and ext[1:].isalnum():
            file_extension = ext[:10]  # Limit extension length
    
    if not file_extension:
        # Default to .jpg if no valid extension found
        file_extension = ".jpg"
    
    # Security: Use UUID to prevent user-controlled filenames
    unique_filename = f"{entity_id}_{uuid.uuid4()}{file_extension}"
    file_path = upload_dir / unique_filename
    
    # Security: Ensure the file_path is within upload_dir (prevent path traversal)
    # Use resolve() only for validation, not for storage
    resolved_path = file_path.resolve()
    resolved_upload_dir = upload_dir.resolve()
    if not str(resolved_path).startswith(str(resolved_upload_dir)):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    # Save file using resolved path (for actual file I/O)
    # Note: CodeQL may flag this as path injection, but it's a false positive because:
    # 1. Extension is sanitized (only alphanumeric)
    # 2. Filename contains UUID (no user-controlled characters)
    # 3. Path is validated to be within upload_dir
    try:
        with open(resolved_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar el archivo: {str(e)}"
        )
    
    # Return relative path for database storage (production-ready, portable)
    # This ensures paths work across different environments (dev, prod, Docker)
    relative_path = file_path.as_posix()  # e.g., "uploads/restaurants/123_uuid.jpg"
    return relative_path, file_size


async def save_restaurant_image_file(file: UploadFile, restaurant_id: int) -> Tuple[str, int]:
    """
    Save uploaded image file to disk for restaurants.
    
    Args:
        file: The uploaded file to save
        restaurant_id: ID of the restaurant
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_upload_file_internal(file, restaurant_id, RESTAURANT_UPLOAD_DIR)


async def save_tour_agency_image_file(file: UploadFile, tour_agency_id: int) -> Tuple[str, int]:
    """
    Save uploaded image file to disk for tour agencies.
    
    Args:
        file: The uploaded file to save
        tour_agency_id: ID of the tour agency
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_upload_file_internal(file, tour_agency_id, TOUR_AGENCY_UPLOAD_DIR)


async def save_tour_image_file(file: UploadFile, tour_id: int) -> Tuple[str, int]:
    """
    Save uploaded image file to disk for tours.
    
    Args:
        file: The uploaded file to save
        tour_id: ID of the tour
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_upload_file_internal(file, tour_id, TOUR_UPLOAD_DIR)


async def save_review_image_file(file: UploadFile, review_id: int) -> Tuple[str, int]:
    """
    Save uploaded image file to disk for reviews.
    
    Args:
        file: The uploaded file to save
        review_id: ID of the review
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_upload_file_internal(file, review_id, REVIEW_UPLOAD_DIR)


def delete_image_file(image_url: str) -> None:
    """
    Delete image file from disk.
    
    Args:
        image_url: Relative or absolute path to the image file
    """
    try:
        file_path = Path(image_url)
        # Handle both relative (new) and absolute (legacy) paths
        if not file_path.is_absolute():
            file_path = file_path.resolve()
        if file_path.exists():
            file_path.unlink()
    except Exception:
        # Silently ignore deletion errors
        pass





async def save_owner_upload_file(file: UploadFile, owner_id: int) -> Tuple[str, int]:
    """
    Save uploaded file to disk for owners.
    
    Args:
        file: The uploaded file to save
        owner_id: ID of the owner
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_upload_file_internal(file, owner_id, OWNER_UPLOAD_DIR)





def _get_app_base_path() -> Path:
    """
    Get the application base path where uploads are stored.
    
    Tries multiple strategies:
    1. Environment variable UPLOAD_BASE_PATH (if set)
    2. Current working directory (most common in Docker/production)
    3. Parent of src directory (if running from project root)
    
    Returns:
        Path object representing the base directory
    """
    # Strategy 1: Check environment variable
    if base_path := os.getenv("UPLOAD_BASE_PATH"):
        return Path(base_path)
    
    # Strategy 2: Use current working directory (default for Docker with WORKDIR /app)
    cwd = Path.cwd()
    
    # Strategy 3: If we're in src/, go up to project root
    # This handles cases where the script is run from different locations
    if cwd.name == "src" and (cwd.parent / "uploads").exists():
        return cwd.parent
    
    return cwd


def resolve_image_path(image_url: str) -> Path:
    """
    Resolve an image URL to an absolute path, handling both relative and legacy absolute paths.
    
    This function provides backward compatibility for images stored with absolute paths
    in older deployments while supporting new relative paths for portability.
    
    Args:
        image_url: Image URL/path from database (relative or absolute)
        
    Returns:
        Resolved absolute Path object
        
    Example:
        >>> resolve_image_path("uploads/tours/123_uuid.jpg")
        PosixPath('/app/uploads/tours/123_uuid.jpg')
        >>> resolve_image_path("/app/uploads/tours/123_uuid.jpg")
        PosixPath('/app/uploads/tours/123_uuid.jpg')
    """
    file_path = Path(image_url)
    if file_path.is_absolute():
        # Legacy absolute path from old deployments - use as-is
        # These paths were stored before we switched to relative paths
        return file_path
    else:
        # New relative path - resolve from application base path
        # This ensures consistency between save and read operations
        base_path = _get_app_base_path()
        resolved = (base_path / file_path).resolve()
        return resolved



def validate_video_file(file: UploadFile) -> None:
    """
    Validate uploaded video file.
    
    Args:
        file: The uploaded file to validate
        
    Raises:
        HTTPException: If validation fails
    """
    # Check MIME type
    if file.content_type not in ALLOWED_VIDEO_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Tipo de archivo no permitido. Tipos permitidos: {', '.join(ALLOWED_VIDEO_MIME_TYPES)}"
        )


async def _save_video_file_internal(
    file: UploadFile, 
    entity_id: int, 
    upload_dir: Path
) -> Tuple[str, int, int]:
    """
    Internal helper to save uploaded video file to disk and extract duration.
    
    Args:
        file: The uploaded file to save
        entity_id: ID of the entity (restaurant, tour_agency, or tour)
        upload_dir: Directory to save the file in
        
    Returns:
        Tuple of (file_path, file_size, duration_in_seconds)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    # Ensure upload directory exists
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    # Validate file size
    if file_size > MAX_VIDEO_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo es demasiado grande. Tamaño máximo: {MAX_VIDEO_FILE_SIZE / 1024 / 1024:.1f} MB"
        )
    
    # Generate unique filename with sanitized extension
    # Security: Extract and validate file extension to prevent path injection
    # Only alphanumeric extensions are allowed (no path separators or special chars)
    file_extension = ""
    if file.filename:
        # Get extension and ensure it's safe (no path separators)
        ext = Path(file.filename).suffix.lower()
        # Only allow one dot followed by alphanumeric characters (no nested dots)
        if ext and ext.startswith('.') and ext[1:].isalnum():
            file_extension = ext[:10]  # Limit extension length
    
    if not file_extension:
        # Default to .mp4 if no valid extension found
        file_extension = ".mp4"
    
    # Security: Use UUID to prevent user-controlled filenames
    unique_filename = f"{entity_id}_video_{uuid.uuid4()}{file_extension}"
    file_path = upload_dir / unique_filename
    
    # Security: Ensure the file_path is within upload_dir (prevent path traversal)
    # Use resolve() only for validation, not for storage
    resolved_path = file_path.resolve()
    resolved_upload_dir = upload_dir.resolve()
    if not str(resolved_path).startswith(str(resolved_upload_dir)):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    # Save file using resolved path (for actual file I/O)
    # Note: CodeQL may flag this as path injection, but it's a false positive because:
    # 1. Extension is sanitized (only alphanumeric)
    # 2. Filename contains UUID (no user-controlled characters)
    # 3. Path is validated to be within upload_dir
    try:
        with open(resolved_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar el archivo: {str(e)}"
        )
    
    # Extract video duration using ffprobe
    # For now, we'll set a default duration. In production, you'd use ffprobe or similar
    # to extract the actual duration
    duration = 0
    try:
        import subprocess
        result = subprocess.run(
            ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', 
             '-of', 'default=noprint_wrappers=1:nokey=1', str(resolved_path)],
            capture_output=True,
            text=True,
            timeout=10
        )
        if result.returncode == 0:
            duration = int(float(result.stdout.strip()))
    except (subprocess.TimeoutExpired, subprocess.SubprocessError, ValueError, FileNotFoundError):
        # If ffprobe is not available or fails, we'll estimate based on file size
        # This is a fallback - in production, ffprobe should be installed
        duration = max(1, file_size // MB_TO_BYTES * ESTIMATED_SECONDS_PER_MB)
    
    # Validate duration
    if duration > MAX_VIDEO_DURATION:
        # Delete the file if duration exceeds limit
        try:
            resolved_path.unlink()
        except Exception:
            pass
        raise HTTPException(
            status_code=400,
            detail=f"El video es demasiado largo. Duración máxima: {MAX_VIDEO_DURATION} segundos"
        )
    
    # Return relative path for database storage (production-ready, portable)
    # This ensures paths work across different environments (dev, prod, Docker)
    relative_path = file_path.as_posix()  # e.g., "uploads/restaurants/123_video_uuid.mp4"
    return relative_path, file_size, duration


async def save_restaurant_video_file(file: UploadFile, restaurant_id: int) -> Tuple[str, int, int]:
    """
    Save uploaded video file to disk for restaurants.
    
    Args:
        file: The uploaded file to save
        restaurant_id: ID of the restaurant
        
    Returns:
        Tuple of (file_path, file_size, duration_in_seconds)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_video_file_internal(file, restaurant_id, RESTAURANT_UPLOAD_DIR)


async def save_tour_agency_video_file(file: UploadFile, tour_agency_id: int) -> Tuple[str, int, int]:
    """
    Save uploaded video file to disk for tour agencies.
    
    Args:
        file: The uploaded file to save
        tour_agency_id: ID of the tour agency
        
    Returns:
        Tuple of (file_path, file_size, duration_in_seconds)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_video_file_internal(file, tour_agency_id, TOUR_AGENCY_UPLOAD_DIR)


async def save_tour_video_file(file: UploadFile, tour_id: int) -> Tuple[str, int, int]:
    """
    Save uploaded video file to disk for tours.
    
    Args:
        file: The uploaded file to save
        tour_id: ID of the tour
        
    Returns:
        Tuple of (file_path, file_size, duration_in_seconds)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    return await _save_video_file_internal(file, tour_id, TOUR_UPLOAD_DIR)


def delete_video_file(video_url: str) -> None:
    """
    Delete video file from disk.
    
    Args:
        video_url: Relative or absolute path to the video file
    """
    try:
        file_path = Path(video_url)
        # Handle both relative (new) and absolute (legacy) paths
        if not file_path.is_absolute():
            file_path = file_path.resolve()
        if file_path.exists():
            file_path.unlink()
    except Exception:
        # Silently ignore deletion errors
        pass


def resolve_video_path(video_url: str) -> Path:
    """
    Resolve a video URL to an absolute path, handling both relative and legacy absolute paths.
    
    This function provides backward compatibility for videos stored with absolute paths
    in older deployments while supporting new relative paths for portability.
    
    Args:
        video_url: Video URL/path from database (relative or absolute)
        
    Returns:
        Resolved absolute Path object
        
    Example:
        >>> resolve_video_path("uploads/tours/123_video_uuid.mp4")
        PosixPath('/app/uploads/tours/123_video_uuid.mp4')
        >>> resolve_video_path("/app/uploads/tours/123_video_uuid.mp4")
        PosixPath('/app/uploads/tours/123_video_uuid.mp4')
    """
    file_path = Path(video_url)
    if file_path.is_absolute():
        # Legacy absolute path from old deployments - use as-is
        # These paths were stored before we switched to relative paths
        return file_path
    else:
        # New relative path - resolve from application base path
        # This ensures consistency between save and read operations
        base_path = _get_app_base_path()
        resolved = (base_path / file_path).resolve()
        return resolved


def validate_pdf_file(file: UploadFile) -> None:
    """
    Validate uploaded PDF file.
    
    Args:
        file: The uploaded file to validate
        
    Raises:
        HTTPException: If validation fails
    """
    if file.content_type not in ALLOWED_PDF_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Tipo de archivo no permitido. Solo se permiten archivos PDF"
        )


async def save_restaurant_pdf_file(file: UploadFile, restaurant_id: int) -> Tuple[str, int]:
    """
    Save uploaded PDF file to disk for restaurants.
    
    Args:
        file: The uploaded file to save
        restaurant_id: ID of the restaurant
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    RESTAURANT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    
    content = await file.read()
    file_size = len(content)
    
    if file_size > MAX_PDF_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"El archivo es demasiado grande. Tamaño máximo: {MAX_PDF_FILE_SIZE / 1024 / 1024:.1f} MB"
        )
    
    file_extension = ".pdf"
    if file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext == ".pdf":
            file_extension = ext
    
    unique_filename = f"{restaurant_id}_menu_{uuid.uuid4()}{file_extension}"
    file_path = RESTAURANT_UPLOAD_DIR / unique_filename
    
    resolved_path = file_path.resolve()
    resolved_upload_dir = RESTAURANT_UPLOAD_DIR.resolve()
    if not str(resolved_path).startswith(str(resolved_upload_dir)):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    try:
        with open(resolved_path, "wb") as f:
            f.write(content)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al guardar el archivo: {str(e)}"
        )
    
    relative_path = file_path.as_posix()
    return relative_path, file_size


def delete_pdf_file(pdf_url: str) -> None:
    """
    Delete PDF file from disk.
    
    Args:
        pdf_url: Relative or absolute path to the PDF file
    """
    try:
        file_path = Path(pdf_url)
        if not file_path.is_absolute():
            file_path = file_path.resolve()
        if file_path.exists():
            file_path.unlink()
    except Exception:
        pass
