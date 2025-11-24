"""Utilities for generating unique verification codes for reservations."""

import random
import string
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from vibetrip_backend.models.tour_reservation import TourReservation
from vibetrip_backend.models.restaurant_reservation import RestaurantReservation


async def generate_unique_verification_code(session: AsyncSession, max_attempts: int = 20) -> str:
    """
    Generate a unique 6-character alphanumeric verification code.

    The code is guaranteed to be unique across both TourReservation and RestaurantReservation tables.
    Uses uppercase letters and digits for better readability (no lowercase to avoid confusion).

    Args:
        session: Async database session
        max_attempts: Maximum number of attempts to generate a unique code

    Returns:
        A unique 6-character alphanumeric code

    Raises:
        ValueError: If unable to generate a unique code after max_attempts
    """
    for attempt in range(max_attempts):
        # Generate a 6-character code using uppercase letters and digits
        # Using uppercase only makes it easier to read and communicate
        code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))

        # Check if code exists in either TourReservation or RestaurantReservation
        tour_result = await session.execute(
            select(TourReservation).where(TourReservation.verification_code == code)
        )
        restaurant_result = await session.execute(
            select(RestaurantReservation).where(RestaurantReservation.verification_code == code)
        )

        # If code doesn't exist in either table, it's unique
        if tour_result.scalar_one_or_none() is None and restaurant_result.scalar_one_or_none() is None:
            return code

    # If we exhausted all attempts, raise an error
    raise ValueError(
        f"Could not generate unique verification code after {max_attempts} attempts. "
        "This is extremely unlikely and may indicate a system issue."
    )


async def free_verification_code(session: AsyncSession, code: str) -> None:
    """
    Generate a new unique verification code for a reservation that currently has the given code.

    Note: This function generates a new unique code since verification_code is now non-nullable.
    The old code will be replaced with a new unique one.

    Args:
        session: Async database session
        code: The verification code to replace with a new unique code
    """
    # Find reservation with this code in TourReservation
    tour_result = await session.execute(
        select(TourReservation).where(TourReservation.verification_code == code)
    )
    tour_reservation = tour_result.scalar_one_or_none()

    if tour_reservation:
        # Generate a new unique code to replace the old one
        new_code = await generate_unique_verification_code(session)
        tour_reservation.verification_code = new_code
        return

    # Find reservation with this code in RestaurantReservation
    restaurant_result = await session.execute(
        select(RestaurantReservation).where(RestaurantReservation.verification_code == code)
    )
    restaurant_reservation = restaurant_result.scalar_one_or_none()

    if restaurant_reservation:
        # Generate a new unique code to replace the old one
        new_code = await generate_unique_verification_code(session)
        restaurant_reservation.verification_code = new_code
