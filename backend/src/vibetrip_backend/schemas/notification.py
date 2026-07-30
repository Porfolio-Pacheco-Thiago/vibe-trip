"""Pydantic schemas for notification endpoints."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from vibetrip_backend.models.notification import NotificationType, RelatedEntityType


class NotificationOut(BaseModel):
    """Schema for notification output."""

    id: int
    type: NotificationType
    title: str
    message: str
    related_entity_id: Optional[int] = None
    related_entity_type: Optional[RelatedEntityType] = None
    is_read: bool
    created_at: datetime
    read_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class NotificationCountOut(BaseModel):
    """Schema for notification count output."""

    unread_count: int
    total_count: int


class NotificationToggleOut(BaseModel):
    """Schema for toggle read status output."""

    is_read: bool
    changed: bool


class BulkUpdateIn(BaseModel):
    """Schema for bulk update input."""

    notification_ids: Optional[List[int]] = Field(
        default=None,
        description="List of notification IDs to update. If null or empty, applies to all notifications."
    )


class BulkUpdateOut(BaseModel):
    """Schema for bulk update output."""

    updated_count: int


class DeleteOut(BaseModel):
    """Schema for delete output."""

    message: str
