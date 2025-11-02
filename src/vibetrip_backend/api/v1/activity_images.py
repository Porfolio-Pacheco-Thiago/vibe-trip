"""API endpoints for activity image management."""

from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_establishment
from vibetrip_backend.core.storage import (
    MAX_IMAGES_PER_ACTIVITY,
    delete_activity_image_file,
    save_activity_upload_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.activity import Activity
from vibetrip_backend.models.activity_image import ActivityImage
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.schemas.activity_image import (
    ActivityImageOut,
    ActivityImageUploadResponse,
)

router = APIRouter()


@router.post(
    "/{activity_id}/images",
    response_model=ActivityImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir imagen a la actividad",
)
async def upload_activity_image(
    activity_id: int,
    file: UploadFile = File(...),
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new image for an activity.
    
    - **activity_id**: ID of the activity
    - **file**: Image file to upload (JPEG, PNG, WebP, GIF)
    
    Returns the uploaded image information.
    """
    # Verify activity exists and check ownership
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Check if the current establishment owns the activity
    if activity.establishment_id != current_establishment.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir imágenes a esta actividad",
        )
    
    # Check image count limit
    count_result = await db.execute(
        select(func.count(ActivityImage.id)).where(
            ActivityImage.activity_id == activity_id
        )
    )
    image_count = count_result.scalar_one()
    
    if image_count >= MAX_IMAGES_PER_ACTIVITY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_ACTIVITY} imágenes por actividad",
        )
    
    # Validate file
    validate_image_file(file)
    
    # Save file to disk
    try:
        image_url, file_size = await save_activity_upload_file(file, activity_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    image = ActivityImage(
        activity_id=activity_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    
    return ActivityImageUploadResponse(
        id=image.id,
        activity_id=image.activity_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.get(
    "/{activity_id}/images",
    response_model=List[ActivityImageOut],
    summary="Obtener imágenes de la actividad",
)
async def get_activity_images(
    activity_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all images for an activity.
    
    - **activity_id**: ID of the activity
    
    Returns a list of all images associated with the activity.
    """
    # Verify activity exists
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Get all images for the activity
    images_result = await db.execute(
        select(ActivityImage)
        .where(ActivityImage.activity_id == activity_id)
        .order_by(ActivityImage.created_at.desc())
    )
    images = images_result.scalars().all()
    
    return images


@router.delete(
    "/{activity_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar imagen de la actividad",
)
async def delete_activity_image(
    activity_id: int,
    image_id: int,
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific image from an activity.
    
    - **activity_id**: ID of the activity
    - **image_id**: ID of the image to delete
    
    Returns 204 No Content on success.
    """
    # Verify activity exists and check ownership
    result = await db.execute(
        select(Activity).where(Activity.id == activity_id)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Actividad no encontrada",
        )
    
    # Check if the current establishment owns the activity
    if activity.establishment_id != current_establishment.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar imágenes de esta actividad",
        )
    
    # Get the image
    result = await db.execute(
        select(ActivityImage).where(
            ActivityImage.id == image_id,
            ActivityImage.activity_id == activity_id,
        )
    )
    image = result.scalar_one_or_none()
    
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada",
        )
    
    # Delete file from disk
    delete_activity_image_file(image.image_url)
    
    # Delete from database
    await db.delete(image)
    await db.commit()


@router.get(
    "/{activity_id}/images/{image_id}/file",
    summary="Obtener archivo de imagen",
    response_class=FileResponse,
)
async def get_activity_image_file(
    activity_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual image file.
    
    - **activity_id**: ID of the activity
    - **image_id**: ID of the image
    
    Returns the image file.
    """
    # Get the image metadata
    result = await db.execute(
        select(ActivityImage).where(
            ActivityImage.id == image_id,
            ActivityImage.activity_id == activity_id,
        )
    )
    image = result.scalar_one_or_none()
    
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada",
        )
    
    # Check if file exists
    # image_url is stored as relative path (e.g., "uploads/activities/123_uuid.jpg")
    # Resolve relative to current working directory for portability
    image_url = image.image_url
    
    # Handle both relative paths (new) and legacy absolute paths (backward compatibility)
    # Old production paths: absolute paths like /app/uploads/activities/123_uuid.jpg
    # New paths: relative paths like uploads/activities/123_uuid.jpg
    file_path = Path(image_url)
    if file_path.is_absolute():
        # Legacy absolute path from old deployments - use as-is
        # These paths were stored before we switched to relative paths
        pass
    else:
        # New relative path - resolve from current working directory
        file_path = file_path.resolve()
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archivo de imagen no encontrado",
        )
    
    # Return the file (use absolute path for FileResponse)
    return FileResponse(
        path=str(file_path),
        media_type=image.mime_type,
        filename=image.original_filename,
    )
