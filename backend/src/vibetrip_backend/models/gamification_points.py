"""Gamification points enumeration."""

from enum import IntEnum


class GamificationPointsUsed(IntEnum):
    """Gamification points that can be used for discounts."""

    TIER_1 = 1500  # 10% discount
    TIER_2 = 2500  # 20% discount
    TIER_3 = 3750  # 30% discount

