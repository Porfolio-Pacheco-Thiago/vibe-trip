from enum import Enum
from typing import List


class UserRole(str, Enum):
    """Centralized user roles for the application."""
    TOURIST = "tourist"
    ESTABLISHMENT = "establishment"
    OWNER = "owner"


# Convenience constants for easy access
ROLES = UserRole
VALID_ROLES = [role.value for role in UserRole]


def is_valid_role(role: str) -> bool:
    """Check if a role string is valid."""
    return role in VALID_ROLES


def get_all_roles() -> List[str]:
    """Get all valid role strings."""
    return VALID_ROLES.copy()
