"""Email service for sending reservation notifications."""

import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import date, time
from typing import Optional
import aiosmtplib

from vibetrip_backend.core.config import settings

logger = logging.getLogger(__name__)


async def send_reservation_email(
    to_email: str,
    first_name: str,
    last_name: str,
    verification_code: str,
    reservation_type: str,  # "tour" or "restaurant"
    establishment_name: str,
    reservation_date: date,
    reservation_time: time,
    attendees: int,
    special_requests: Optional[str] = None,
) -> bool:
    """
    Send a reservation confirmation email with verification code.

    Args:
        to_email: Recipient email address
        first_name: Customer's first name
        last_name: Customer's last name
        verification_code: 4-character alphanumeric verification code
        reservation_type: Type of reservation ("tour" or "restaurant")
        establishment_name: Name of the tour or restaurant
        reservation_date: Date of the reservation
        reservation_time: Time of the reservation
        attendees: Number of attendees
        special_requests: Optional special requests

    Returns:
        True if email was sent successfully, False otherwise
    """
    # Check if email is configured
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.warning(
            "Email service not configured. Skipping email for reservation. "
            "Please set SMTP_USER and SMTP_PASSWORD in .env file."
        )
        return False

    try:
        # Create message
        message = MIMEMultipart("alternative")
        message["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL or settings.SMTP_USER}>"
        message["To"] = to_email
        message["Subject"] = f"Confirmación de Reserva - VibeTrip"

        # Format date and time for display
        date_str = reservation_date.strftime("%d/%m/%Y")
        time_str = reservation_time.strftime("%H:%M")

        # Create email body
        text_content = f"""
¡Hola {first_name} {last_name}!

Tu reserva ha sido confirmada exitosamente.

DETALLES DE LA RESERVA:
━━━━━━━━━━━━━━━━━━━━
Tipo: {reservation_type.capitalize()}
Establecimiento: {establishment_name}
Fecha: {date_str}
Hora: {time_str}
Cantidad de personas: {attendees}
{f'Solicitudes especiales: {special_requests}' if special_requests else ''}

CÓDIGO DE VERIFICACIÓN: {verification_code}
━━━━━━━━━━━━━━━━━━━━

Importante: Presenta este código de 4 dígitos al llegar al establecimiento.
El personal lo utilizará para confirmar tu reserva.

¡Esperamos que disfrutes tu experiencia!

Saludos,
Equipo VibeTrip
"""

        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">¡Reserva Confirmada! ✓</h1>
    </div>

    <div style="background-color: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
        <p style="font-size: 16px; margin-bottom: 20px;">¡Hola <strong>{first_name} {last_name}</strong>!</p>

        <p style="font-size: 16px; margin-bottom: 25px;">Tu reserva ha sido confirmada exitosamente.</p>

        <div style="background-color: white; padding: 25px; border-radius: 8px; margin-bottom: 25px; border-left: 4px solid #667eea;">
            <h2 style="color: #667eea; margin-top: 0; font-size: 20px;">Detalles de la Reserva</h2>

            <table style="width: 100%; border-collapse: collapse;">
                <tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555;">Tipo:</td>
                    <td style="padding: 10px 0;">{reservation_type.capitalize()}</td>
                </tr>
                <tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555;">Establecimiento:</td>
                    <td style="padding: 10px 0;">{establishment_name}</td>
                </tr>
                <tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555;">Fecha:</td>
                    <td style="padding: 10px 0;">{date_str}</td>
                </tr>
                <tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555;">Hora:</td>
                    <td style="padding: 10px 0;">{time_str}</td>
                </tr>
                <tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555;">Personas:</td>
                    <td style="padding: 10px 0;">{attendees}</td>
                </tr>
                {f'''<tr>
                    <td style="padding: 10px 0; font-weight: bold; color: #555; vertical-align: top;">Solicitudes especiales:</td>
                    <td style="padding: 10px 0;">{special_requests}</td>
                </tr>''' if special_requests else ''}
            </table>
        </div>

        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 25px; border-radius: 8px; text-align: center; margin-bottom: 25px;">
            <p style="color: white; margin: 0 0 10px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Código de Verificación</p>
            <div style="background-color: white; padding: 15px; border-radius: 5px; display: inline-block;">
                <span style="font-size: 36px; font-weight: bold; color: #667eea; letter-spacing: 8px; font-family: 'Courier New', monospace;">{verification_code}</span>
            </div>
        </div>

        <div style="background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
            <p style="margin: 0; font-size: 14px; color: #856404;">
                <strong>⚠️ Importante:</strong> Presenta este código de 4 dígitos al llegar al establecimiento.
                El personal lo utilizará para confirmar tu reserva.
            </p>
        </div>

        <p style="font-size: 16px; color: #555; margin-bottom: 5px;">¡Esperamos que disfrutes tu experiencia!</p>

        <p style="font-size: 14px; color: #888; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd;">
            Saludos,<br>
            <strong>Equipo VibeTrip</strong>
        </p>
    </div>
</body>
</html>
"""

        # Attach both text and HTML versions
        part1 = MIMEText(text_content, "plain", "utf-8")
        part2 = MIMEText(html_content, "html", "utf-8")

        message.attach(part1)
        message.attach(part2)

        # Send email
        await aiosmtplib.send(
            message,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USER,
            password=settings.SMTP_PASSWORD,
            start_tls=True,
        )

        logger.info(f"Reservation email sent successfully to {to_email}")
        return True

    except Exception as e:
        logger.error(f"Failed to send reservation email to {to_email}: {str(e)}")
        return False
