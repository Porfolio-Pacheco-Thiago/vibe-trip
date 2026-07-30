"""API endpoints for establishment owner notifications."""

import logging
from typing import List, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.core.security import get_current_owner
from vibetrip_backend.db.session import get_session
from vibetrip_backend.models.notification import UserType
from vibetrip_backend.models.owner import Owner
from vibetrip_backend.schemas.notification import (
    BulkUpdateIn,
    BulkUpdateOut,
    DeleteOut,
    NotificationCountOut,
    NotificationOut,
    NotificationToggleOut,
)
from vibetrip_backend.services.notification_service import NotificationService

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get(
    "/notifications",
    response_model=List[NotificationOut],
    status_code=status.HTTP_200_OK,
)
async def get_notifications(
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
    limit: int = Query(default=20, ge=1, le=100, description="Results per page"),
    offset: int = Query(default=0, ge=0, description="Number of results to skip"),
):
    """
    Get all notifications for the current establishment owner.

    Notifications are ordered by creation date (most recent first).

    **Query Parameters:**
    - `limit`: Maximum number of notifications to return (default: 20, max: 100)
    - `offset`: Number of notifications to skip (default: 0)
    """
    service = NotificationService(db)
    notifications = await service.get_user_notifications(
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
        limit=limit,
        offset=offset,
    )
    return [NotificationOut.model_validate(n) for n in notifications]


@router.get(
    "/notifications/unread",
    response_model=List[NotificationOut],
    status_code=status.HTTP_200_OK,
)
async def get_unread_notifications(
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
    limit: int = Query(default=20, ge=1, le=100, description="Results per page"),
    offset: int = Query(default=0, ge=0, description="Number of results to skip"),
):
    """
    Get only unread notifications for the current establishment owner.

    Notifications are ordered by creation date (most recent first).

    **Query Parameters:**
    - `limit`: Maximum number of notifications to return (default: 20, max: 100)
    - `offset`: Number of notifications to skip (default: 0)
    """
    service = NotificationService(db)
    notifications = await service.get_user_notifications(
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
        is_read=False,
        limit=limit,
        offset=offset,
    )
    return [NotificationOut.model_validate(n) for n in notifications]


@router.get(
    "/notifications/count",
    response_model=NotificationCountOut,
    status_code=status.HTTP_200_OK,
)
async def get_notification_counts(
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Get notification counts for the current establishment owner.

    Returns the total number of notifications and the number of unread notifications.
    This endpoint is optimized for polling (recommended interval: 30-60 seconds).
    """
    service = NotificationService(db)
    counts = await service.get_notification_counts(
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
    )
    return NotificationCountOut(**counts)


# Bulk operations must be defined BEFORE routes with path parameters
# to ensure proper route matching
@router.patch(
    "/notifications/read",
    response_model=BulkUpdateOut,
    status_code=status.HTTP_200_OK,
)
async def bulk_mark_notifications_read(
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
    payload: Optional[BulkUpdateIn] = Body(default=None),
):
    """
    Mark multiple notifications as read.

    **Request Body (optional):**
    - `notification_ids`: List of notification IDs to mark as read.
      If not provided or empty, all unread notifications will be marked as read.
    """
    service = NotificationService(db)
    notification_ids = payload.notification_ids if payload and payload.notification_ids else None
    updated_count = await service.bulk_mark_read(
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
        notification_ids=notification_ids,
    )
    await db.commit()
    return BulkUpdateOut(updated_count=updated_count)


@router.patch(
    "/notifications/unread",
    response_model=BulkUpdateOut,
    status_code=status.HTTP_200_OK,
)
async def bulk_mark_notifications_unread(
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
    payload: Optional[BulkUpdateIn] = Body(default=None),
):
    """
    Mark multiple notifications as unread.

    **Request Body (optional):**
    - `notification_ids`: List of notification IDs to mark as unread.
      If not provided or empty, all read notifications will be marked as unread.
    """
    service = NotificationService(db)
    notification_ids = payload.notification_ids if payload and payload.notification_ids else None
    updated_count = await service.bulk_mark_unread(
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
        notification_ids=notification_ids,
    )
    await db.commit()
    return BulkUpdateOut(updated_count=updated_count)


# Routes with path parameters must come AFTER specific routes
@router.patch(
    "/notifications/{notification_id}",
    response_model=NotificationToggleOut,
    status_code=status.HTTP_200_OK,
)
async def toggle_notification_read_status(
    notification_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Toggle the read/unread status of a notification.

    If the notification is currently unread, it will be marked as read.
    If the notification is currently read, it will be marked as unread.
    """
    service = NotificationService(db)
    result = await service.toggle_read_status(
        notification_id=notification_id,
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
    )

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notificación no encontrada",
        )

    await db.commit()
    return NotificationToggleOut(**result)


@router.delete(
    "/notifications/{notification_id}",
    response_model=DeleteOut,
    status_code=status.HTTP_200_OK,
)
async def delete_notification(
    notification_id: int,
    current_owner: Owner = Depends(get_current_owner),
    db: AsyncSession = Depends(get_session),
):
    """
    Delete a notification.

    Only the owner of the notification can delete it.
    """
    service = NotificationService(db)
    deleted = await service.delete_notification(
        notification_id=notification_id,
        user_id=current_owner.id,
        user_type=UserType.ESTABLISHMENT_OWNER,
    )

    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notificación no encontrada",
        )

    await db.commit()
    return DeleteOut(message="Notificación eliminada exitosamente")
