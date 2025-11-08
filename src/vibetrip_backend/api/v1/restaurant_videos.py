"""API endpoints for restaurant video management."""

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.core.storage import (
    MAX_VIDEOS_PER_ESTABLISHMENT,
    delete_video_file,
    resolve_video_path,
    save_establishment_video_file,
    validate_video_file,
)
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.models.restaurant import Restaurant
from vibetrip_backend.models.restaurant_video import RestaurantVideo
from vibetrip_backend.schemas.restaurant_video import (
    RestaurantVideoOut,
    RestaurantVideoUploadResponse,
)

router = APIRouter()


@router.post(
    "/{restaurant_id}/videos",
    response_model=RestaurantVideoUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Subir video al restaurante",
)
async def upload_restaurant_video(
    restaurant_id: int,
    file: UploadFile = File(...),
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Upload a new video for a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    - **file**: Video file to upload (MP4, MPEG, MOV, AVI, WebM)
    
    Returns the uploaded video information.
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
            detail="No tienes permiso para subir videos a este restaurante",
        )
    
    # Check video count limit
    count_result = await db.execute(
        select(func.count(RestaurantVideo.id)).where(
            RestaurantVideo.restaurant_id == restaurant_id
        )
    )
    video_count = count_result.scalar_one()
    
    if video_count >= MAX_VIDEOS_PER_ESTABLISHMENT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Se ha alcanzado el límite máximo de {MAX_VIDEOS_PER_ESTABLISHMENT} videos por restaurante",
        )
    
    # Validate file
    validate_video_file(file)
    
    # Save file to disk and extract duration
    try:
        video_url, file_size, duration = await save_establishment_video_file(file, restaurant_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar el archivo: {str(e)}",
        )
    
    # Create database record
    video = RestaurantVideo(
        restaurant_id=restaurant_id,
        video_url=video_url,
        original_filename=file.filename or "unknown",
        file_size=file_size,
        mime_type=file.content_type or "application/octet-stream",
        duration=duration,
    )
    db.add(video)
    await db.commit()
    await db.refresh(video)
    
    return RestaurantVideoUploadResponse(
        id=video.id,
        restaurant_id=video.restaurant_id,
        video_url=video.video_url,
        original_filename=video.original_filename,
        file_size=video.file_size,
        mime_type=video.mime_type,
        duration=video.duration,
    )


@router.get(
    "/{restaurant_id}/videos",
    response_model=List[RestaurantVideoOut],
    summary="Obtener videos del restaurante",
)
async def get_restaurant_videos(
    restaurant_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve all videos for a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    
    Returns a list of all videos associated with the restaurant.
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
    
    # Get all videos for the restaurant
    videos_result = await db.execute(
        select(RestaurantVideo)
        .where(RestaurantVideo.restaurant_id == restaurant_id)
        .order_by(RestaurantVideo.created_at.desc())
    )
    videos = videos_result.scalars().all()
    
    return videos


@router.delete(
    "/{restaurant_id}/videos/{video_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar video del restaurante",
)
async def delete_restaurant_video(
    restaurant_id: int,
    video_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a specific video from a restaurant.
    
    - **restaurant_id**: ID of the restaurant
    - **video_id**: ID of the video to delete
    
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
            detail="No tienes permiso para eliminar videos de este restaurante",
        )
    
    # Get the video
    video_result = await db.execute(
        select(RestaurantVideo).where(
            RestaurantVideo.id == video_id,
            RestaurantVideo.restaurant_id == restaurant_id,
        )
    )
    video = video_result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video no encontrado",
        )
    
    # Delete file from disk
    delete_video_file(video.video_url)
    
    # Delete from database
    await db.delete(video)
    await db.commit()


@router.get(
    "/{restaurant_id}/videos/{video_id}/file",
    summary="Obtener archivo de video",
    response_class=FileResponse,
)
async def get_restaurant_video_file(
    restaurant_id: int,
    video_id: int,
    db: AsyncSession = Depends(get_session),
):
    """
    Retrieve the actual video file.
    
    - **restaurant_id**: ID of the restaurant
    - **video_id**: ID of the video
    
    Returns the video file.
    """
    # Get the video metadata
    result = await db.execute(
        select(RestaurantVideo).where(
            RestaurantVideo.id == video_id,
            RestaurantVideo.restaurant_id == restaurant_id,
        )
    )
    video = result.scalar_one_or_none()
    
    if not video:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Video no encontrado",
        )
    
    # Resolve video path (handles both relative and absolute paths)
    file_path = resolve_video_path(video.video_url)
    
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archivo de video no encontrado",
        )
    
    # Return the file (use absolute path for FileResponse)
    return FileResponse(
        path=str(file_path),
        media_type=video.mime_type,
        filename=video.original_filename,
    )
