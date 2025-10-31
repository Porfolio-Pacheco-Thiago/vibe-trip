from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import Boolean, DateTime, String
from datetime import datetime
from typing import Optional
from vibetrip_backend.db.base import Base


class Tourist(Base):
    __tablename__ = "tourists"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="0")
    verification_code: Mapped[Optional[str]] = mapped_column(nullable=True)
    code_expiration: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
