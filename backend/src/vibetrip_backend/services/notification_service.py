"""Notification service for managing user notifications."""

import logging
from datetime import datetime, timezone
from typing import Dict, List, Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from vibetrip_backend.models.notification import (
    Notification,
    NotificationType,
    RelatedEntityType,
    UserType,
)

logger = logging.getLogger(__name__)


class NotificationService:
    """Service for managing notifications."""

    def __init__(self, db: AsyncSession):
        """Initialize the notification service.

        Args:
            db: Async database session
        """
        self.db = db

    async def create_notification(
        self,
        user_id: int,
        user_type: UserType,
        notification_type: NotificationType,
        title: str,
        message: str,
        related_entity_id: Optional[int] = None,
        related_entity_type: Optional[RelatedEntityType] = None,
    ) -> Notification:
        """Create a new notification for a user.

        Args:
            user_id: ID of the user to notify
            user_type: Type of user (tourist or establishment_owner)
            notification_type: Type of notification
            title: Notification title (max 100 chars)
            message: Notification message
            related_entity_id: Optional ID of related entity (booking/review)
            related_entity_type: Optional type of related entity

        Returns:
            The created Notification object
        """
        notification = Notification(
            user_id=user_id,
            user_type=user_type,
            type=notification_type,
            title=title[:100],  # Ensure title doesn't exceed max length
            message=message,
            related_entity_id=related_entity_id,
            related_entity_type=related_entity_type,
        )
        self.db.add(notification)
        await self.db.flush()
        await self.db.refresh(notification)

        logger.info(
            f"Created notification {notification.id} for {user_type.value} user {user_id}: {notification_type.value}"
        )

        return notification

    async def get_user_notifications(
        self,
        user_id: int,
        user_type: UserType,
        is_read: Optional[bool] = None,
        limit: int = 20,
        offset: int = 0,
    ) -> List[Notification]:
        """Get notifications for a user.

        Args:
            user_id: ID of the user
            user_type: Type of user
            is_read: Optional filter for read/unread status
            limit: Maximum number of notifications to return (max 100)
            offset: Number of notifications to skip

        Returns:
            List of Notification objects
        """
        # Ensure limit doesn't exceed maximum
        limit = min(limit, 100)

        query = (
            select(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.user_type == user_type,
            )
            .order_by(Notification.created_at.desc())
        )

        if is_read is not None:
            query = query.where(Notification.is_read == is_read)

        query = query.offset(offset).limit(limit)

        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_notification_counts(
        self,
        user_id: int,
        user_type: UserType,
    ) -> Dict[str, int]:
        """Get notification counts for a user.

        Args:
            user_id: ID of the user
            user_type: Type of user

        Returns:
            Dictionary with unread_count and total_count
        """
        # Get total count
        total_result = await self.db.execute(
            select(func.count(Notification.id)).where(
                Notification.user_id == user_id,
                Notification.user_type == user_type,
            )
        )
        total_count = total_result.scalar_one()

        # Get unread count
        unread_result = await self.db.execute(
            select(func.count(Notification.id)).where(
                Notification.user_id == user_id,
                Notification.user_type == user_type,
                Notification.is_read == False,  # noqa: E712 - SQLAlchemy requires == for boolean comparisons
            )
        )
        unread_count = unread_result.scalar_one()

        return {"unread_count": unread_count, "total_count": total_count}

    async def get_notification_by_id(
        self,
        notification_id: int,
        user_id: int,
        user_type: UserType,
    ) -> Optional[Notification]:
        """Get a specific notification by ID, validating ownership.

        Args:
            notification_id: ID of the notification
            user_id: ID of the user (for ownership validation)
            user_type: Type of user

        Returns:
            Notification object if found and owned by user, None otherwise
        """
        result = await self.db.execute(
            select(Notification).where(
                Notification.id == notification_id,
                Notification.user_id == user_id,
                Notification.user_type == user_type,
            )
        )
        return result.scalar_one_or_none()

    async def toggle_read_status(
        self,
        notification_id: int,
        user_id: int,
        user_type: UserType,
    ) -> Optional[Dict[str, bool]]:
        """Toggle the read status of a notification.

        Args:
            notification_id: ID of the notification
            user_id: ID of the user (for ownership validation)
            user_type: Type of user

        Returns:
            Dictionary with is_read and changed flags, or None if not found
        """
        notification = await self.get_notification_by_id(
            notification_id, user_id, user_type
        )

        if not notification:
            return None

        # Toggle the read status
        new_is_read = not notification.is_read
        notification.is_read = new_is_read

        if new_is_read:
            notification.read_at = datetime.now(timezone.utc)
        else:
            notification.read_at = None

        await self.db.flush()

        logger.info(
            f"Toggled notification {notification_id} read status to {new_is_read}"
        )

        return {"is_read": new_is_read, "changed": True}

    async def mark_as_read(
        self,
        notification_id: int,
        user_id: int,
        user_type: UserType,
    ) -> Optional[Dict[str, bool]]:
        """Mark a notification as read (used when viewing a notification).

        Args:
            notification_id: ID of the notification
            user_id: ID of the user (for ownership validation)
            user_type: Type of user

        Returns:
            Dictionary with is_read and changed flags, or None if not found
        """
        notification = await self.get_notification_by_id(
            notification_id, user_id, user_type
        )

        if not notification:
            return None

        was_read = notification.is_read

        if not was_read:
            notification.is_read = True
            notification.read_at = datetime.now(timezone.utc)
            await self.db.flush()

        return {"is_read": True, "changed": not was_read}

    async def bulk_mark_read(
        self,
        user_id: int,
        user_type: UserType,
        notification_ids: Optional[List[int]] = None,
    ) -> int:
        """Mark multiple notifications as read.

        Args:
            user_id: ID of the user
            user_type: Type of user
            notification_ids: Optional list of notification IDs. If None, marks all unread.

        Returns:
            Number of notifications updated
        """
        query = (
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.user_type == user_type,
                Notification.is_read == False,  # noqa: E712 - SQLAlchemy requires == for boolean comparisons
            )
            .values(is_read=True, read_at=func.now())
        )

        if notification_ids:
            query = query.where(Notification.id.in_(notification_ids))

        result = await self.db.execute(query)
        await self.db.flush()

        updated_count = result.rowcount
        logger.info(
            f"Bulk marked {updated_count} notifications as read for {user_type.value} user {user_id}"
        )

        return updated_count

    async def bulk_mark_unread(
        self,
        user_id: int,
        user_type: UserType,
        notification_ids: Optional[List[int]] = None,
    ) -> int:
        """Mark multiple notifications as unread.

        Args:
            user_id: ID of the user
            user_type: Type of user
            notification_ids: Optional list of notification IDs. If None, marks all read notifications as unread.

        Returns:
            Number of notifications updated
        """
        query = (
            update(Notification)
            .where(
                Notification.user_id == user_id,
                Notification.user_type == user_type,
                Notification.is_read == True,  # noqa: E712 - SQLAlchemy requires == for boolean comparisons
            )
            .values(is_read=False, read_at=None)
        )

        if notification_ids:
            query = query.where(Notification.id.in_(notification_ids))

        result = await self.db.execute(query)
        await self.db.flush()

        updated_count = result.rowcount
        logger.info(
            f"Bulk marked {updated_count} notifications as unread for {user_type.value} user {user_id}"
        )

        return updated_count

    async def delete_notification(
        self,
        notification_id: int,
        user_id: int,
        user_type: UserType,
    ) -> bool:
        """Delete a notification.

        Args:
            notification_id: ID of the notification
            user_id: ID of the user (for ownership validation)
            user_type: Type of user

        Returns:
            True if deleted, False if not found
        """
        notification = await self.get_notification_by_id(
            notification_id, user_id, user_type
        )

        if not notification:
            return False

        await self.db.delete(notification)
        await self.db.flush()

        logger.info(
            f"Deleted notification {notification_id} for {user_type.value} user {user_id}"
        )

        return True
