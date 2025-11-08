"""API endpoints for tour image management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.core.storage import (
    MAX_IMAGES_PER_ESTABLISHMENT,
    delete_image_file,
    resolve_image_path,
    save_upload_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tour import Tour
from vibetrip_backend.models.tour_image import TourImage
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.schemas.tour_image import (
    TourImageOut,
    TourImageUploadResponse,
)

router = APIRouter()


@router.post(
    "/{tour_id}/images",
    response_model=TourImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir imagen al tour",
)
async def upload_tour_image(
    tour_id: int,
    file: UploadFile = File(...),
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new image for a tour.
    
    - **tour_id**: ID of the tour
    - **file**: Image file to upload (JPEG, PNG, WebP, GIF)
    
    Returns the uploaded image information.
    """
    # Verify tour exists
    result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )
    
    # Verify the owner owns the tours agency
    agency_result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tour.agency_id)
    )
    agency = agency_result.scalar_one_or_none()
    
    if not agency or agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir imágenes a este tour",
        )
    
    # Check image count limit
    count_result = await db.execute(
        select(func.count(TourImage.id)).where(
            TourImage.tour_id == tour_id
        )
    )
    image_count = count_result.scalar_one()
    
    if image_count >= MAX_IMAGES_PER_ESTABLISHMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_ESTABLISHMENT} imágenes por tour",
        )
    
    # Validate file
    validate_image_file(file)
    
    # Save file to disk
    try:
        image_url, file_size = await save_upload_file(file, tour_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    image = TourImage(
        tour_id=tour_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    
    return TourImageUploadResponse(
        id=image.id,
        tour_id=image.tour_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.get(
    "/{tour_id}/images",
    response_model=List[TourImageOut],
    summary="Obtener imágenes del tour",
)
async def get_tour_images(
    tour_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all images for a tour.
    
    - **tour_id**: ID of the tour
    
    Returns a list of all images associated with the tour.
    """
    # Verify tour exists
    result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )
    
    # Get all images for the tour
    images_result = await db.execute(
        select(TourImage)
        .where(TourImage.tour_id == tour_id)
        .order_by(TourImage.created_at.desc())
    )
    images = images_result.scalars().all()
    
    return images


@router.delete(
    "/{tour_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar imagen del tour",
)
async def delete_tour_image(
    tour_id: int,
    image_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific image from a tour.
    
    - **tour_id**: ID of the tour
    - **image_id**: ID of the image to delete
    
    Returns 204 No Content on success.
    """
    # Get the tour
    result = await db.execute(
        select(Tour).where(Tour.id == tour_id)
    )
    tour = result.scalar_one_or_none()
    if not tour:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tour no encontrado",
        )
    
    # Verify the owner owns the tours agency
    agency_result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tour.agency_id)
    )
    agency = agency_result.scalar_one_or_none()
    
    if not agency or agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar imágenes de este tour",
        )
    
    # Get the image
    image_result = await db.execute(
        select(TourImage).where(
            TourImage.id == image_id,
            TourImage.tour_id == tour_id,
        )
    )
    image = image_result.scalar_one_or_none()
    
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
    "/{tour_id}/images/{image_id}/file",
    summary="Obtener archivo de imagen",
    response_class=FileResponse,
)
async def get_tour_image_file(
    tour_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual image file.
    
    - **tour_id**: ID of the tour
    - **image_id**: ID of the image
    
    Returns the image file.
    """
    # Get the image metadata
    result = await db.execute(
        select(TourImage).where(
            TourImage.id == image_id,
            TourImage.tour_id == tour_id,
        )
    )
    image = result.scalar_one_or_none()
    
    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Imagen no encontrada",
        )
    
    # Resolve image path (handles both relative and absolute paths)
    file_path = resolve_image_path(image.image_url)
    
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
