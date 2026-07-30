"""Notification model for in-app notifications."""

from datetime import datetime
from enum import Enum
from typing import Optional

from sqlalchemy import Boolean, DateTime, Index, Integer, String, Text
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from vibetrip_backend.db.base import Base


class UserType(str, Enum):
    """Type of user for notifications."""
    TOURIST = "tourist"
    ESTABLISHMENT_OWNER = "establishment_owner"


class NotificationType(str, Enum):
    """Types of notifications that can be sent."""
    BOOKING_CREATED = "booking_created"
    BOOKING_CONFIRMED = "booking_confirmed"
    BOOKING_CANCELLED = "booking_cancelled"
    REVIEW_RECEIVED = "review_received"
    REVIEW_RESPONSE = "review_response"
    SLOT_FULL = "slot_full"


class RelatedEntityType(str, Enum):
    """Types of entities that can be related to a notification."""
    BOOKING = "booking"
    REVIEW = "review"


class Notification(Base):
    """Model for storing user notifications."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    user_type: Mapped[UserType] = mapped_column(
        SQLEnum(UserType, native_enum=False, length=30),
        nullable=False
    )
    type: Mapped[NotificationType] = mapped_column(
        SQLEnum(NotificationType, native_enum=False, length=30),
        nullable=False
    )
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    related_entity_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    related_entity_type: Mapped[Optional[RelatedEntityType]] = mapped_column(
        SQLEnum(RelatedEntityType, native_enum=False, length=20),
        nullable=True
    )
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    read_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Composite index for efficient queries on user notifications
    # Includes user_id, user_type, and is_read since all queries filter by these fields
    __table_args__ = (
        Index('ix_notifications_user_id_user_type_is_read', 'user_id', 'user_type', 'is_read'),
        Index('ix_notifications_created_at', 'created_at'),
    )
