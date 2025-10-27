from enum import Enum
from typing import List


class EstablishmentType(str, Enum):
    """Standardized establishment types for the application."""

    ACTIVIDAD = "Actividad"
    RESTAURANTE = "Restaurante"
    HOSPEDAJE = "Hospedaje"


# Convenience constants for easy access
ESTABLISHMENT_TYPES = EstablishmentType
VALID_ESTABLISHMENT_TYPES = [establishment_type.value for establishment_type in EstablishmentType]


def is_valid_establishment_type(establishment_type: str) -> bool:
    """Check if an establishment type string is valid."""
    return establishment_type in VALID_ESTABLISHMENT_TYPES


def get_all_establishment_types() -> List[str]:
    """Get all valid establishment type strings."""
    return VALID_ESTABLISHMENT_TYPES.copy()
