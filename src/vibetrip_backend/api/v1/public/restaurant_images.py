"""API endpoints for restaurant image management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.core.storage import (
    MAX_IMAGES_PER_RESTAURANT,
    delete_image_file,
    resolve_image_path,
    save_restaurant_image_file,
    validate_image_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_image import RestaurantImage
from vibetrip_backend.schemas.restaurant_image import (
    RestaurantImageOut,
    RestaurantImageUploadResponse,
)

router = APIRouter()


@router.post(
    "/{restaurant_id}/images",
    response_model=RestaurantImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir imagen al restaurante",
)
async def upload_restaurant_image(
    restaurant_id: int,
    file: UploadFile = File(...),
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new image for a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    - **file**: Image file to upload (JPEG, PNG, WebP, GIF)
    
    Returns the uploaded image information.
    """
    # Verify restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para subir imágenes a este restaurante",
        )
    
    # Check image count limit
    count_result = await db.execute(
        select(func.count(RestaurantImage.id)).where(
            RestaurantImage.restaurant_id == restaurant_id
        )
    )
    image_count = count_result.scalar_one()
    
    if image_count >= MAX_IMAGES_PER_RESTAURANT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_IMAGES_PER_RESTAURANT} imágenes por restaurante",
        )
    
    # Validate file
    validate_image_file(file)
    
    # Save file to disk
    try:
        image_url, file_size = await save_restaurant_image_file(file, restaurant_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    image = RestaurantImage(
        restaurant_id=restaurant_id,
        image_url=image_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)
    
    return RestaurantImageUploadResponse(
        id=image.id,
        restaurant_id=image.restaurant_id,
        image_url=image.image_url,
        original_filename=image.original_filename,
        file_size=image.file_size,
        mime_type=image.mime_type,
    )


@router.get(
    "/{restaurant_id}/images",
    response_model=List[RestaurantImageOut],
    summary="Obtener imágenes del restaurante",
)
async def get_restaurant_images(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all images for a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    
    Returns a list of all images associated with the restaurant.
    """
    # Verify restaurant exists
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Get all images for the restaurant
    images_result = await db.execute(
        select(RestaurantImage)
        .where(RestaurantImage.restaurant_id == restaurant_id)
        .order_by(RestaurantImage.created_at.desc())
    )
    images = images_result.scalars().all()
    
    return images


@router.delete(
    "/{restaurant_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar imagen del restaurante",
)
async def delete_restaurant_image(
    restaurant_id: int,
    image_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific image from a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    - **image_id**: ID of the image to delete
    
    Returns 204 No Content on success.
    """
    # Get the restaurant
    result = await db.execute(
        select(Restaurant).where(Restaurant.id == restaurant_id)
    )
    restaurant = result.scalar_one_or_none()
    if not restaurant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    
    # Check if the current owner owns the restaurant
    if restaurant.owner_id != current_owner.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para eliminar imágenes de este restaurante",
        )
    
    # Get the image
    image_result = await db.execute(
        select(RestaurantImage).where(
            RestaurantImage.id == image_id,
            RestaurantImage.restaurant_id == restaurant_id,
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
    "/{restaurant_id}/images/{image_id}/file",
    summary="Obtener archivo de imagen",
    response_class=FileResponse,
)
async def get_restaurant_image_file(
    restaurant_id: int,
    image_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual image file.
    
    - **restaurant_id**: ID of the restaurant
    - **image_id**: ID of the image
    
    Returns the image file.
    """
    # Get the image metadata
    result = await db.execute(
        select(RestaurantImage).where(
            RestaurantImage.id == image_id,
            RestaurantImage.restaurant_id == restaurant_id,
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
        # Provide more detailed error information for debugging
        import os
        cwd = os.getcwd()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Archivo de imagen no encontrado. Ruta buscada: {file_path}, CWD: {cwd}, image_url: {image.image_url}",
        )
    
    # Return the file (use absolute path for FileResponse)
    return FileResponse(
        path=str(file_path),
        media_type=image.mime_type,
        filename=image.original_filename,
    )
