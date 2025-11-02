"""File storage utilities for handling image uploads."""

import uuid
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile

# Configuration for file storage
UPLOAD_DIR = Path("uploads/establishments")
ACTIVITY_UPLOAD_DIR = Path("uploads/activities")
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_IMAGES_PER_ESTABLISHMENT = 20
MAX_IMAGES_PER_ACTIVITY = 20
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg", 
    "image/png",
    "image/webp",
    "image/gif",
}

# Video configuration
MAX_VIDEO_FILE_SIZE = 100 * 1024 * 1024  # 100 MB
MAX_VIDEOS_PER_ESTABLISHMENT = 10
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


def ensure_upload_dir():
    """Ensure the upload directory exists."""
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def ensure_activity_upload_dir():
    """Ensure the activity upload directory exists."""
    ACTIVITY_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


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
    unique_filename = f"{establishment_id}_{uuid.uuid4()}{file_extension}"
    file_path = UPLOAD_DIR / unique_filename
    
    # Security: Ensure the file_path is within UPLOAD_DIR (prevent path traversal)
    # Use resolve() only for validation, not for storage
    resolved_path = file_path.resolve()
    resolved_upload_dir = UPLOAD_DIR.resolve()
    if not str(resolved_path).startswith(str(resolved_upload_dir)):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    # Save file using resolved path (for actual file I/O)
    # Note: CodeQL may flag this as path injection, but it's a false positive because:
    # 1. Extension is sanitized (only alphanumeric)
    # 2. Filename contains UUID (no user-controlled characters)
    # 3. Path is validated to be within UPLOAD_DIR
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
    relative_path = file_path.as_posix()  # e.g., "uploads/establishments/123_uuid.jpg"
    return relative_path, file_size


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


async def save_activity_upload_file(file: UploadFile, activity_id: int) -> Tuple[str, int]:
    """
    Save uploaded file to disk for activities.
    
    Args:
        file: The uploaded file to save
        activity_id: ID of the activity
        
    Returns:
        Tuple of (file_path, file_size)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    ensure_activity_upload_dir()
    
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
    unique_filename = f"{activity_id}_{uuid.uuid4()}{file_extension}"
    file_path = ACTIVITY_UPLOAD_DIR / unique_filename
    
    # Security: Ensure the file_path is within ACTIVITY_UPLOAD_DIR (prevent path traversal)
    # Use resolve() only for validation, not for storage
    resolved_path = file_path.resolve()
    resolved_upload_dir = ACTIVITY_UPLOAD_DIR.resolve()
    if not str(resolved_path).startswith(str(resolved_upload_dir)):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    # Save file using resolved path (for actual file I/O)
    # Note: CodeQL may flag this as path injection, but it's a false positive because:
    # 1. Extension is sanitized (only alphanumeric)
    # 2. Filename contains UUID (no user-controlled characters)
    # 3. Path is validated to be within ACTIVITY_UPLOAD_DIR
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
    relative_path = file_path.as_posix()  # e.g., "uploads/activities/123_uuid.jpg"
    return relative_path, file_size


def delete_activity_image_file(image_url: str) -> None:
    """
    Delete activity image file from disk.
    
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


async def save_video_file(file: UploadFile, establishment_id: int) -> Tuple[str, int, int]:
    """
    Save uploaded video file to disk and extract duration.
    
    Args:
        file: The uploaded file to save
        establishment_id: ID of the establishment
        
    Returns:
        Tuple of (file_path, file_size, duration_in_seconds)
        
    Raises:
        HTTPException: If file size exceeds limit or save fails
    """
    ensure_upload_dir()
    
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
    unique_filename = f"{establishment_id}_video_{uuid.uuid4()}{file_extension}"
    file_path = UPLOAD_DIR / unique_filename
    
    # Security: Ensure the file_path is within UPLOAD_DIR (prevent path traversal)
    # This check prevents any path traversal attempts by validating the resolved path
    file_path = file_path.resolve()
    if not str(file_path).startswith(str(UPLOAD_DIR.resolve())):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo no válido"
        )
    
    # Save file temporarily to extract duration
    # Note: CodeQL may flag this as path injection, but it's a false positive because:
    # 1. Extension is sanitized (only alphanumeric)
    # 2. Filename contains UUID (no user-controlled characters)
    # 3. Path is validated to be within UPLOAD_DIR
    try:
        with open(file_path, "wb") as f:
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
             '-of', 'default=noprint_wrappers=1:nokey=1', str(file_path)],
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
            file_path.unlink()
        except Exception:
            pass
        raise HTTPException(
            status_code=400,
            detail=f"El video es demasiado largo. Duración máxima: {MAX_VIDEO_DURATION} segundos"
        )
    
    # Return the path as string, file size, and duration
    # Don't add leading slash if path is already absolute (starts with /)
    path_str = file_path.as_posix()
    if not path_str.startswith('/'):
        path_str = f'/{path_str}'
    return path_str, file_size, duration


def delete_video_file(video_url: str) -> None:
    """
    Delete video file from disk.
    
    Args:
        video_url: Path to the video file
    """
    try:
        # Remove leading '/' to get the correct relative path
        file_path = Path(video_url.lstrip('/'))
        if file_path.exists():
            file_path.unlink()
    except Exception:
        # Silently ignore deletion errors
        pass


def get_file_path(file_url: str) -> Path:
    """
    Convert a file URL to a Path object, handling both absolute and relative paths.
    
    Args:
        file_url: The URL/path to the file
        
    Returns:
        Path object pointing to the file
    """
    file_path = Path(file_url)
    if not file_path.exists() and file_url.startswith('/'):
        # Try without the leading slash if it has one
        file_path = Path(file_url[1:])
    return file_path
