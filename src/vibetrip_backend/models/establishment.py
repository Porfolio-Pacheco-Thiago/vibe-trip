from typing import List, Optional

from sqlalchemy import JSON
from sqlalchemy import Enum as SQLEnum
from sqlalchemy import Boolean, DateTime, Float, String, Text, Index
from datetime import datetime
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.core.establishment_types import EstablishmentType
from vibetrip_backend.db.base import Base


class Establishment(Base):
    __tablename__ = "establishments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    country: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    locality: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    place_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    postal_code: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    additional_info: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    formatted_address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True, index=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True, index=True)

    # Contact and profile fields
    name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    social_networks: Mapped[Optional[List[str]]] = mapped_column(JSON, nullable=True)
    website: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    type: Mapped[Optional[EstablishmentType]] = mapped_column(
        SQLEnum(EstablishmentType), nullable=True
    )
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="0")
    verification_code: Mapped[Optional[str]] = mapped_column(nullable=True)
    code_expiration: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    __table_args__ = (
        Index('idx_establishments_lat_lng', 'latitude', 'longitude'),
    )
