"""API endpoints for tours agency image management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.core.storage import (
    MAX_IMAGES_PER_TOUR_AGENCY,
    delete_image_file,
    resolve_image_path,
    save_tour_agency_image_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.tours_agency import ToursAgency
from vibetrip_backend.models.tours_agency_image import ToursAgencyImage
from vibetrip_backend.schemas.tours_agency_image import (
    ToursAgencyImageOut,
    ToursAgencyImageUploadResponse,
)

router = APIRouter()


@router.post(
    "/{tours_agency_id}/images",
    response_model=ToursAgencyImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir imagen a la agencia de tours",
)
async def upload_tours_agency_image(
    tours_agency_id: int,
    file: UploadFile = File(...),
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new image for a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    - **file**: Image file to upload (JPEG, PNG, WebP, GIF)
    
    Returns the uploaded image information.
    """
    # Verify tours agency exists
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Check if the current owner owns the tours agency
    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir imágenes a esta agencia de tours",
        )
    
    # Check image count limit
    count_result = await db.execute(
        select(func.count(ToursAgencyImage.id)).where(
            ToursAgencyImage.tours_agency_id == tours_agency_id
        )
    )
    image_count = count_result.scalar_one()
    
    if image_count >= MAX_IMAGES_PER_TOUR_AGENCY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_TOUR_AGENCY} imágenes por agencia de tours",
        )
    
    # Validate file
    validate_image_file(file)
    
    # Save file to disk
    try:
        image_url, file_size = await save_tour_agency_image_file(file, tours_agency_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    image = ToursAgencyImage(
        tours_agency_id=tours_agency_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    
    return ToursAgencyImageUploadResponse(
        id=image.id,
        tours_agency_id=image.tours_agency_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.get(
    "/{tours_agency_id}/images",
    response_model=List[ToursAgencyImageOut],
    summary="Obtener imágenes de la agencia de tours",
)
async def get_tours_agency_images(
    tours_agency_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all images for a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    
    Returns a list of all images associated with the tours agency.
    """
    # Verify tours agency exists
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Get all images for the tours agency
    images_result = await db.execute(
        select(ToursAgencyImage)
        .where(ToursAgencyImage.tours_agency_id == tours_agency_id)
        .order_by(ToursAgencyImage.created_at.desc())
    )
    images = images_result.scalars().all()
    
    return images


@router.delete(
    "/{tours_agency_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar imagen de la agencia de tours",
)
async def delete_tours_agency_image(
    tours_agency_id: int,
    image_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific image from a tours agency.
    
    - **tours_agency_id**: ID of the tours agency
    - **image_id**: ID of the image to delete
    
    Returns 204 No Content on success.
    """
    # Get the tours agency
    result = await db.execute(
        select(ToursAgency).where(ToursAgency.id == tours_agency_id)
    )
    tours_agency = result.scalar_one_or_none()
    if not tours_agency:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Agencia de tours no encontrada",
        )
    
    # Check if the current owner owns the tours agency
    if tours_agency.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar imágenes de esta agencia de tours",
        )
    
    # Get the image
    image_result = await db.execute(
        select(ToursAgencyImage).where(
            ToursAgencyImage.id == image_id,
            ToursAgencyImage.tours_agency_id == tours_agency_id,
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
    "/{tours_agency_id}/images/{image_id}/file",
    summary="Obtener archivo de imagen",
    response_class=FileResponse,
)
async def get_tours_agency_image_file(
    tours_agency_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual image file.
    
    - **tours_agency_id**: ID of the tours agency
    - **image_id**: ID of the image
    
    Returns the image file.
    """
    # Get the image metadata
    result = await db.execute(
        select(ToursAgencyImage).where(
            ToursAgencyImage.id == image_id,
            ToursAgencyImage.tours_agency_id == tours_agency_id,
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
