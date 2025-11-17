from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from vibetrip_backend.db.base import Base

if TYPE_CHECKING:
    from vibetrip_backend.models.tourist import Tourist
    from vibetrip_backend.models.review import Review


class ReviewLike(Base):
    __tablename__ = "review_likes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    
    # Foreign keys
    tourist_id: Mapped[int] = mapped_column(ForeignKey("tourists.id", ondelete="CASCADE"), nullable=False, index=True)
    review_id: Mapped[int] = mapped_column(ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False, index=True)
    
    # Timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    
    # Relationships
    tourist: Mapped["Tourist"] = relationship("Tourist", back_populates="review_likes")
    review: Mapped["Review"] = relationship("Review", back_populates="review_likes")
    
    # Ensure a tourist can only like a review once
    __table_args__ = (
        UniqueConstraint('tourist_id', 'review_id', name='unique_tourist_review_like'),
    )
