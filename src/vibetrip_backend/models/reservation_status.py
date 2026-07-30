"""Reservation status enumeration."""

from enum import Enum


class ReservationStatus(str, Enum):
    """Status of a reservation."""

    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
