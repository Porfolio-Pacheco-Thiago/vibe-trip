import aiosmtplib
from datetime import date, time
from typing import Optional
from fastapi import HTTPException
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema
from vibetrip_backend.core.config import settings

conf = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM,
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_STARTTLS=settings.MAIL_STARTTLS,
    MAIL_SSL_TLS=settings.MAIL_SSL_TLS,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True,
    SUPPRESS_SEND=settings.SUPPRESS_SEND,
)


async def send_email(to_email: str, subject: str, body: str, html: str = None):
    if conf.SUPPRESS_SEND:
        print(f"[TEST MODE] Email no enviado a {to_email} (SUPPRESS_SEND=True)")
        print(f"[TEST MODE] Subject: {subject}")
        return

    print(f"[EMAIL] Preparing to send email to {to_email}")
    print(f"[EMAIL] Mail server: {conf.MAIL_SERVER}:{conf.MAIL_PORT}")
    print(f"[EMAIL] Mail from: {conf.MAIL_FROM}")
    print(f"[EMAIL] Mail username: {conf.MAIL_USERNAME}")
    print(f"[EMAIL] STARTTLS: {conf.MAIL_STARTTLS}, SSL_TLS: {conf.MAIL_SSL_TLS}")

    message = MessageSchema(
        subject=subject,
        recipients=[to_email],
        body=html if html else body,
        subtype="html" if html else "plain",
    )

    fm = FastMail(conf)
    try:
        print("[EMAIL] Creating FastMail instance...")
        print(f"[EMAIL] Sending email to {to_email}...")
        await fm.send_message(message)
        print(f"[EMAIL] ✓ Email sent successfully to {to_email}")
    except aiosmtplib.errors.SMTPAuthenticationError as e:
        error_msg = f"Error de autenticación SMTP al enviar email a {to_email}. Verifica las credenciales. Error: {str(e)}"
        print(f"[EMAIL] ✗ SMTP Authentication Error: {error_msg}")
        import traceback

        traceback.print_exc()
        raise HTTPException(
            status_code=400,
            detail=error_msg,
        )
    except aiosmtplib.errors.SMTPException as e:
        error_msg = f"No se pudo enviar el email a {to_email}. Error SMTP: {str(e)}"
        print(f"[EMAIL] ✗ SMTP Error: {error_msg}")
        print(f"[EMAIL] Error type: {type(e).__name__}")
        import traceback

        traceback.print_exc()
        raise HTTPException(
            status_code=400,
            detail=error_msg,
        )
    except Exception as e:
        error_msg = f"Error inesperado al enviar email a {to_email}: {str(e)}"
        print(f"[EMAIL] ✗ Unexpected Error: {error_msg}")
        print(f"[EMAIL] Error type: {type(e).__name__}")
        print(f"[EMAIL] Error class: {type(e)}")
        import traceback

        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail=error_msg,
        )


def create_verification_email_html(code: str) -> str:
    """Crea un email HTML profesional para el código de verificación"""
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verificación de Cuenta</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Arial', 'Helvetica', sans-serif; background-color: #f4f4f4;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f4f4;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
                                <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">VibeTrip</h1>
                                <p style="margin: 10px 0 0 0; color: #ffffff; font-size: 14px; opacity: 0.9;">Tu aventura comienza aquí</p>
                            </td>
                        </tr>

                        <!-- Content -->
                        <tr>
                            <td style="padding: 40px 30px;">
                                <h2 style="margin: 0 0 20px 0; color: #333333; font-size: 24px; font-weight: 600;">Verifica tu cuenta</h2>
                                <p style="margin: 0 0 20px 0; color: #666666; font-size: 16px; line-height: 1.5;">
                                    ¡Gracias por registrarte en VibeTrip! Para completar tu registro, por favor usa el siguiente código de verificación:
                                </p>

                                <!-- Verification Code Box -->
                                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                        <td style="padding: 30px 0; text-align: center;">
                                            <div style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px; padding: 20px 40px;">
                                                <span style="color: #ffffff; font-size: 32px; font-weight: 700; letter-spacing: 8px; font-family: 'Courier New', monospace;">{code}</span>
                                            </div>
                                        </td>
                                    </tr>
                                </table>

                                <p style="margin: 20px 0 0 0; color: #666666; font-size: 14px; line-height: 1.5;">
                                    Este código expirará en <strong>5 minutos</strong>. Si no solicitaste este código, puedes ignorar este mensaje.
                                </p>
                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f8f9fa; padding: 30px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                                <p style="margin: 0; color: #999999; font-size: 12px; line-height: 1.5;">
                                    Este es un mensaje automático, por favor no respondas a este correo.
                                </p>
                                <p style="margin: 10px 0 0 0; color: #999999; font-size: 12px;">
                                    2025 VibeTrip.
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def create_cancellation_email_html(
    first_name: str,
    last_name: str,
    verification_code: str,
    reservation_type: str,
    establishment_name: str,
    reservation_date: date,
    reservation_time: time,
    attendees: int,
    cancelled_by: str,  # "user" or "owner"
    to_email: str = "",
) -> str:
    """Crea un email HTML profesional para notificación de cancelación de reserva"""

    # Format date and time for display - Spanish format
    months_es = [
        "enero",
        "febrero",
        "marzo",
        "abril",
        "mayo",
        "junio",
        "julio",
        "agosto",
        "septiembre",
        "octubre",
        "noviembre",
        "diciembre",
    ]
    days_es = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]

    day_name = days_es[reservation_date.weekday()]
    month_name = months_es[reservation_date.month - 1]
    date_str_long = (
        f"{day_name}, {reservation_date.day} de {month_name} de {reservation_date.year}"
    )
    # Format time as HH:MM (without seconds)
    time_str = reservation_time.strftime("%H:%M")
    attendees_str = (
        f"{attendees} persona" if attendees == 1 else f"{attendees} personas"
    )

    # Customize message based on who cancelled
    if cancelled_by == "owner":
        cancellation_message = f"Lamentablemente, el establecimiento <strong>{establishment_name}</strong> ha cancelado tu reserva."
        cancellation_reason = "El establecimiento te contactará si es necesario proporcionar más información sobre esta cancelación."
    else:
        cancellation_message = f"Tu reserva en <strong>{establishment_name}</strong> ha sido cancelada exitosamente."
        cancellation_reason = "Si tienes alguna pregunta, puedes contactar directamente al establecimiento."

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Cancelación de Reserva - VibeTrip</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #0a0a0a; color: #ffffff;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0a0a0a;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto; background-color: #1a1a1a; border-radius: 12px; overflow: hidden; border: 1px solid #2a2a2a;">

                        <!-- Header with X Icon -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); padding: 30px; text-align: center;">
                                <div style="background-color: rgba(255,255,255,0.2); width: 60px; height: 60px; border-radius: 50%; margin: 0 auto 15px; font-size: 32px; line-height: 60px;">
                                    ✕
                                </div>
                                <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Reserva Cancelada</h1>
                            </td>
                        </tr>

                        <!-- Email Sent Notice -->
                        <tr>
                            <td style="padding: 25px 30px; background-color: #1e293b; border-bottom: 1px solid #2a2a2a;">
                                <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                        <td style="background-color: #dc2626; width: 40px; height: 40px; border-radius: 8px; text-align: center; font-size: 20px; vertical-align: middle;">
                                            📧
                                        </td>
                                        <td style="padding-left: 12px; vertical-align: middle;">
                                            <p style="margin: 0; font-size: 14px; font-weight: 600; color: #ffffff;">Notificación de cancelación</p>
                                            <p style="margin: 3px 0 0 0; font-size: 13px; color: #94a3b8;">Enviado a {to_email if to_email else first_name + " " + last_name}</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Cancellation Message -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <p style="margin: 0 0 15px 0; font-size: 16px; color: #ffffff; line-height: 1.6;">
                                    Hola {first_name},
                                </p>
                                <p style="margin: 0; font-size: 16px; color: #ffffff; line-height: 1.6;">
                                    {cancellation_message}
                                </p>
                            </td>
                        </tr>

                        <!-- Cancelled Reservation Details -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <h2 style="margin: 0 0 5px 0; font-size: 18px; font-weight: 600; color: #ffffff;">Detalles de la Reserva Cancelada</h2>
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 15px;">
                                    <tr>
                                        <td style="background-color: #e2e8f0; width: 60px; height: 60px; border-radius: 8px; vertical-align: top;"></td>
                                        <td style="padding-left: 15px; vertical-align: top;">
                                            <h3 style="margin: 0; font-size: 20px; font-weight: 700; color: #ffffff;">{establishment_name}</h3>
                                            <p style="margin: 5px 0 0 0; font-size: 14px; color: #94a3b8; line-height: 1.4;">{reservation_type.capitalize()}</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Reservation Information -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <h2 style="margin: 0 0 20px 0; font-size: 18px; font-weight: 600; color: #ffffff;">Información de la Reserva</h2>

                                <!-- Date and Time -->
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 15px;">
                                    <tr>
                                        <td width="50%" style="padding-right: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">📅</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Fecha</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{date_str_long}</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="50%" style="padding-left: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">🕐</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Hora</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{time_str}</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>

                                <!-- Attendees and Code -->
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 15px;">
                                    <tr>
                                        <td width="50%" style="padding-right: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">👥</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Comensales</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{attendees_str}</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="50%" style="padding-left: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">🔢</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Código</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{verification_code}</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Important Information -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 6px;">
                                    <tr>
                                        <td style="padding: 15px;">
                                            <p style="margin: 0; font-size: 14px; color: #92400e; line-height: 1.6;">
                                                <strong style="color: #78350f;">ℹ️ Información:</strong> {cancellation_reason}
                                            </p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Call to Action -->
                        <tr>
                            <td style="padding: 30px; text-align: center; border-bottom: 1px solid #2a2a2a;">
                                <p style="margin: 0; font-size: 15px; color: #94a3b8; line-height: 1.6;">
                                    ¿Buscas otra experiencia? Explora nuestras opciones disponibles
                                </p>
                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="padding: 25px 30px; background-color: #0f172a; text-align: center;">
                                <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b;">
                                    Este es un mensaje automático, por favor no respondas a este correo.
                                </p>
                                <p style="margin: 0; font-size: 13px; color: #475569; font-weight: 500;">
                                    2025 <strong style="color: #06b6d4;">VibeTrip</strong> · Tu aventura comienza aquí
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """


def create_reservation_email_html(
    first_name: str,
    last_name: str,
    verification_code: str,
    reservation_type: str,
    establishment_name: str,
    reservation_date: date,
    reservation_time: time,
    attendees: int,
    special_requests: Optional[str] = None,
    to_email: str = "",
) -> str:
    """Crea un email HTML profesional para confirmación de reserva con código de verificación"""

    # Format date and time for display - Spanish format
    months_es = [
        "enero",
        "febrero",
        "marzo",
        "abril",
        "mayo",
        "junio",
        "julio",
        "agosto",
        "septiembre",
        "octubre",
        "noviembre",
        "diciembre",
    ]
    days_es = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]

    day_name = days_es[reservation_date.weekday()]
    month_name = months_es[reservation_date.month - 1]
    date_str_long = (
        f"{day_name}, {reservation_date.day} de {month_name} de {reservation_date.year}"
    )
    # Format time as HH:MM (without seconds)
    time_str = reservation_time.strftime("%H:%M")
    attendees_str = (
        f"{attendees} persona" if attendees == 1 else f"{attendees} personas"
    )

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirmación de Reserva - VibeTrip</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #0a0a0a; color: #ffffff;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0a0a0a;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto; background-color: #1a1a1a; border-radius: 12px; overflow: hidden; border: 1px solid #2a2a2a;">

                        <!-- Header with Checkmark -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); padding: 30px; text-align: center;">
                                <div style="background-color: rgba(255,255,255,0.2); width: 60px; height: 60px; border-radius: 50%; margin: 0 auto 15px; font-size: 32px; line-height: 60px;">
                                    ✓
                                </div>
                                <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Reserva creada</h1>
                            </td>
                        </tr>

                        <!-- Email Sent Notice -->
                        <tr>
                            <td style="padding: 25px 30px; background-color: #1e293b; border-bottom: 1px solid #2a2a2a;">
                                <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                        <td style="background-color: #0ea5e9; width: 40px; height: 40px; border-radius: 8px; text-align: center; font-size: 20px; vertical-align: middle;">
                                            📧
                                        </td>
                                        <td style="padding-left: 12px; vertical-align: middle;">
                                            <p style="margin: 0; font-size: 14px; font-weight: 600; color: #ffffff;">Email de confirmación</p>
                                            <p style="margin: 3px 0 0 0; font-size: 13px; color: #94a3b8;">Enviado a {
        to_email if to_email else first_name + " " + last_name
    }</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Restaurant Details -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <h2 style="margin: 0 0 5px 0; font-size: 18px; font-weight: 600; color: #ffffff;">Detalles del {
        reservation_type.capitalize()
    }</h2>
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 15px;">
                                    <tr>
                                        <td style="background-color: #e2e8f0; width: 60px; height: 60px; border-radius: 8px; vertical-align: top;"></td>
                                        <td style="padding-left: 15px; vertical-align: top;">
                                            <h3 style="margin: 0; font-size: 20px; font-weight: 700; color: #ffffff;">{
        establishment_name
    }</h3>
                                            <p style="margin: 5px 0 0 0; font-size: 14px; color: #94a3b8; line-height: 1.4;">Disfruta de la mejor experiencia en {
        establishment_name
    }</p>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Reservation Information -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <h2 style="margin: 0 0 20px 0; font-size: 18px; font-weight: 600; color: #ffffff;">Información de tu Reserva</h2>

                                <!-- Date and Time -->
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 15px;">
                                    <tr>
                                        <td width="50%" style="padding-right: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">📅</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Fecha</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{
        date_str_long
    }</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="50%" style="padding-left: 7px; vertical-align: top;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                                <tr>
                                                    <td style="padding: 15px;">
                                                        <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 30px; vertical-align: top; font-size: 20px;">🕐</td>
                                                                <td style="padding-left: 10px; vertical-align: top;">
                                                                    <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Hora</p>
                                                                    <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{
        time_str
    }</p>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>

                                <!-- Attendees -->
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e293b; border-radius: 8px; border: 1px solid #2a2a2a;">
                                    <tr>
                                        <td style="padding: 15px;">
                                            <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                                <tr>
                                                    <td style="width: 30px; vertical-align: top; font-size: 20px;">👥</td>
                                                    <td style="padding-left: 10px; vertical-align: top;">
                                                        <p style="margin: 0; font-size: 12px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Comensales</p>
                                                        <p style="margin: 3px 0 0 0; font-size: 14px; color: #ffffff; font-weight: 600;">{
        attendees_str
    }</p>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>

                        <!-- Verification Code - Prominent Display -->
                        <tr>
                            <td style="padding: 30px; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-bottom: 1px solid #2a2a2a; text-align: center;">
                                <p style="margin: 0 0 15px 0; font-size: 14px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px;">Tu Código de Reserva</p>
                                <table cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto; background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); border-radius: 12px; box-shadow: 0 8px 20px rgba(6, 182, 212, 0.3);">
                                    <tr>
                                        <td style="padding: 20px 30px;">
                                            <span style="font-size: 48px; font-weight: 900; color: #ffffff; letter-spacing: 12px; font-family: 'Courier New', monospace;">{
        verification_code
    }</span>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 15px 0 0 0; font-size: 13px; color: #94a3b8; line-height: 1.5;">
                                    Presenta este código al llegar al establecimiento
                                </p>
                            </td>
                        </tr>

                        <!-- Important Information -->
                        <tr>
                            <td style="padding: 30px; border-bottom: 1px solid #2a2a2a;">
                                <h2 style="margin: 0 0 15px 0; font-size: 18px; font-weight: 600; color: #ffffff;">Información Importante</h2>
                                <table width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 6px; margin-bottom: 15px;">
                                    <tr>
                                        <td style="padding: 15px;">
                                            <p style="margin: 0; font-size: 14px; color: #92400e; line-height: 1.6;">
                                                <strong style="color: #78350f;">⏰ Puntualidad:</strong> Te recomendamos llegar <strong>10 minutos antes</strong> de tu hora de reserva.
                                            </p>
                                        </td>
                                    </tr>
                                </table>

                                <table width="100%" cellspacing="0" cellpadding="0" border="0">
                                    <tr>
                                        <td style="padding: 5px 0; color: #94a3b8; font-size: 14px; line-height: 1.8;">
                                            • <span style="color: #ffffff; font-weight: 500;">Cancelación:</span> Puedes cancelar hasta <strong style="color: #ffffff;">24 horas antes</strong> de tu reserva
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; color: #94a3b8; font-size: 14px; line-height: 1.8;">
                                            • <span style="color: #ffffff; font-weight: 500;">Código de verificación:</span> Trae tu número de reserva <strong style="color: #ffffff;">{
        verification_code
    }</strong>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 5px 0; color: #94a3b8; font-size: 14px; line-height: 1.8;">
                                            • <span style="color: #ffffff; font-weight: 500;">Consultas:</span> Si tienes alguna duda, contacta directamente al establecimiento
                                        </td>
                                    </tr>
                                    {
        f'''<tr>
                                        <td style="padding: 5px 0; color: #94a3b8; font-size: 14px; line-height: 1.8;">
                                            • <span style="color: #ffffff; font-weight: 500;">Solicitudes especiales:</span> {special_requests}
                                        </td>
                                    </tr>'''
        if special_requests
        else ""
    }
                                </table>
                            </td>
                        </tr>

                        <!-- Call to Action -->
                        <tr>
                            <td style="padding: 30px; text-align: center; border-bottom: 1px solid #2a2a2a;">
                                <table cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto;">
                                    <tr>
                                        <td style="background: linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%); border-radius: 8px; box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);">
                                            <a href="#" style="display: block; color: #ffffff; text-decoration: none; padding: 14px 32px; font-weight: 600; font-size: 15px;">
                                                Ver {reservation_type.capitalize()}
                                            </a>
                                        </td>
                                    </tr>
                                </table>
                                <p style="margin: 15px 0 0 0; font-size: 13px; color: #64748b;">
                                    ¿Necesitas hacer cambios? Visita tu panel de reservas
                                </p>
                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="padding: 25px 30px; background-color: #0f172a; text-align: center;">
                                <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b;">
                                    Este es un mensaje automático, por favor no respondas a este correo.
                                </p>
                                <p style="margin: 0; font-size: 13px; color: #475569; font-weight: 500;">
                                    2025 <strong style="color: #06b6d4;">VibeTrip</strong> · Tu aventura comienza aquí
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    """
