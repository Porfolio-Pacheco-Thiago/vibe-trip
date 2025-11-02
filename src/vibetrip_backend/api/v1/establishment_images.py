"""API endpoints for establishment image management."""

from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_establishment
from vibetrip_backend.core.storage import (
    MAX_IMAGES_PER_ESTABLISHMENT,
    delete_image_file,
    save_upload_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.establishment import Establishment
from vibetrip_backend.models.establishment_image import EstablishmentImage
from vibetrip_backend.schemas.establishment_image import (
    EstablishmentImageOut,
    EstablishmentImageUploadResponse,
)

router = APIRouter()


@router.post(
    "/{establishment_id}/images",
    response_model=EstablishmentImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir imagen al establecimiento",
)
async def upload_establishment_image(
    establishment_id: int,
    file: UploadFile = File(...),
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new image for an establishment.
    
    - **establishment_id**: ID of the establishment
    - **file**: Image file to upload (JPEG, PNG, WebP, GIF)
    
    Returns the uploaded image information.
    """
    # Check if the current establishment matches the target establishment
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir imágenes a este establecimiento",
        )
    
    # Verify establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # Check image count limit
    count_result = await db.execute(
        select(func.count(EstablishmentImage.id)).where(
            EstablishmentImage.establishment_id == establishment_id
        )
    )
    image_count = count_result.scalar_one()
    
    if image_count >= MAX_IMAGES_PER_ESTABLISHMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_ESTABLISHMENT} imágenes por establecimiento",
        )
    
    # Validate file
    validate_image_file(file)
    
    # Save file to disk
    try:
        image_url, file_size = await save_upload_file(file, establishment_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    image = EstablishmentImage(
        establishment_id=establishment_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    
    return EstablishmentImageUploadResponse(
        id=image.id,
        establishment_id=image.establishment_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.get(
    "/{establishment_id}/images",
    response_model=List[EstablishmentImageOut],
    summary="Obtener imágenes del establecimiento",
)
async def get_establishment_images(
    establishment_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all images for an establishment.
    
    - **establishment_id**: ID of the establishment
    
    Returns a list of all images associated with the establishment.
    """
    # Verify establishment exists
    result = await db.execute(
        select(Establishment).where(Establishment.id == establishment_id)
    )
    establishment = result.scalar_one_or_none()
    if not establishment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Establecimiento no encontrado",
        )
    
    # Get all images for the establishment
    images_result = await db.execute(
        select(EstablishmentImage)
        .where(EstablishmentImage.establishment_id == establishment_id)
        .order_by(EstablishmentImage.created_at.desc())
    )
    images = images_result.scalars().all()
    
    return images


@router.delete(
    "/{establishment_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar imagen del establecimiento",
)
async def delete_establishment_image(
    establishment_id: int,
    image_id: int,
    current_establishment: Establishment = Depends(get_current_establishment),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific image from an establishment.
    
    - **establishment_id**: ID of the establishment
    - **image_id**: ID of the image to delete
    
    Returns 204 No Content on success.
    """
    # Check if the current establishment matches the target establishment
    if current_establishment.id != establishment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar imágenes de este establecimiento",
        )
    
    # Get the image
    result = await db.execute(
        select(EstablishmentImage).where(
            EstablishmentImage.id == image_id,
            EstablishmentImage.establishment_id == establishment_id,
        )
    )
    image = result.scalar_one_or_none()
    
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada",
        )
    
    # Delete file from disk
    delete_image_file(image.image_url)
    
    # Delete from database
    await db.delete(image)
    await db.commit()


@router.get(
    "/{establishment_id}/images/{image_id}/file",
    summary="Obtener archivo de imagen",
    response_class=FileResponse,
)
async def get_establishment_image_file(
    establishment_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual image file.
    
    - **establishment_id**: ID of the establishment
    - **image_id**: ID of the image
    
    Returns the image file.
    """
    # Get the image metadata
    result = await db.execute(
        select(EstablishmentImage).where(
            EstablishmentImage.id == image_id,
            EstablishmentImage.establishment_id == establishment_id,
        )
    )
    image = result.scalar_one_or_none()
    
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada",
        )
    
    # Check if file exists
    # image_url is stored as relative path (e.g., "uploads/establishments/123_uuid.jpg")
    # Resolve relative to current working directory for portability
    image_url = image.image_url
    
    # Handle both relative paths (new) and legacy absolute paths (backward compatibility)
    # Old production paths: absolute paths like /app/uploads/establishments/123_uuid.jpg
    # New paths: relative paths like uploads/establishments/123_uuid.jpg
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
