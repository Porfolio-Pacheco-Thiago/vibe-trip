from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from vibetrip_backend.db.base import Base


class Tourist(Base):
    __tablename__ = "tourists"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
