"""Payment method enum for reservations."""

import enum


class PaymentMethod(str, enum.Enum):
    """Payment methods available for reservations."""

    TARJETA = "tarjeta"  # Credit/Debit card
    TRANSFERENCIA = "transferencia"  # Bank transfer
    EFECTIVO = "efectivo"  # Cash
    MERCADOPAGO = "mercadopago"  # MercadoPago
