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
        print(f"[TEST MODE] Email no enviado")
        return

    message = MessageSchema(
        subject=subject,
        recipients=[to_email],
        body=html if html else body,
        subtype="html" if html else "plain",
    )
    fm = FastMail(conf)
    try:
        await fm.send_message(message)
    except aiosmtplib.errors.SMTPException as e:
        raise HTTPException(
            status_code=400,
            detail=f"No se pudo enviar el email a {to_email}. Error: {str(e)}",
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
) -> str:
    """Crea un email HTML profesional para confirmación de reserva con código de verificación"""

    # Format date and time for display
    date_str = reservation_date.strftime("%d/%m/%Y")
    time_str = reservation_time.strftime("%H:%M")

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirmación de Reserva</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Arial', 'Helvetica', sans-serif; background-color: #f4f4f4;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f4f4;">
            <tr>
                <td style="padding: 40px 20px;">
                    <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                        <!-- Header -->
                        <tr>
                            <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
                                <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">¡Reserva Confirmada! ✓</h1>
                            </td>
                        </tr>

                        <!-- Content -->
                        <tr>
                            <td style="padding: 40px 30px;">
                                <p style="margin: 0 0 20px 0; color: #666666; font-size: 16px; line-height: 1.5;">
                                    ¡Hola <strong>{first_name} {last_name}</strong>!
                                </p>
                                <p style="margin: 0 0 25px 0; color: #666666; font-size: 16px; line-height: 1.5;">
                                    Tu reserva ha sido confirmada exitosamente.
                                </p>

                                <!-- Reservation Details -->
                                <div style="background-color: #f8f9fa; padding: 25px; border-radius: 8px; margin-bottom: 25px; border-left: 4px solid #667eea;">
                                    <h2 style="margin: 0 0 15px 0; color: #667eea; font-size: 20px; font-weight: 600;">Detalles de la Reserva</h2>
                                    <table style="width: 100%; border-collapse: collapse;">
                                        <tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555;">Tipo:</td>
                                            <td style="padding: 10px 0; color: #333333;">{reservation_type.capitalize()}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555;">Establecimiento:</td>
                                            <td style="padding: 10px 0; color: #333333;">{establishment_name}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555;">Fecha:</td>
                                            <td style="padding: 10px 0; color: #333333;">{date_str}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555;">Hora:</td>
                                            <td style="padding: 10px 0; color: #333333;">{time_str}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555;">Personas:</td>
                                            <td style="padding: 10px 0; color: #333333;">{attendees}</td>
                                        </tr>
                                        {f'''<tr>
                                            <td style="padding: 10px 0; font-weight: bold; color: #555555; vertical-align: top;">Solicitudes especiales:</td>
                                            <td style="padding: 10px 0; color: #333333;">{special_requests}</td>
                                        </tr>''' if special_requests else ''}
                                    </table>
                                </div>

                                <!-- Verification Code -->
                                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 25px; border-radius: 8px; text-align: center; margin-bottom: 25px;">
                                    <p style="color: #ffffff; margin: 0 0 10px 0; font-size: 14px; text-transform: uppercase; letter-spacing: 1px;">Código de Verificación</p>
                                    <div style="background-color: #ffffff; padding: 15px; border-radius: 5px; display: inline-block;">
                                        <span style="font-size: 36px; font-weight: bold; color: #667eea; letter-spacing: 8px; font-family: 'Courier New', monospace;">{verification_code}</span>
                                    </div>
                                </div>

                                <!-- Important Notice -->
                                <div style="background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                                    <p style="margin: 0; font-size: 14px; color: #856404;">
                                        <strong>⚠️ Importante:</strong> Presenta este código de 4 dígitos al llegar al establecimiento. El personal lo utilizará para confirmar tu reserva.
                                    </p>
                                </div>

                                <p style="margin: 0; font-size: 16px; color: #555555;">¡Esperamos que disfrutes tu experiencia!</p>
                            </td>
                        </tr>

                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f8f9fa; padding: 30px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                                <p style="margin: 0; color: #999999; font-size: 12px; line-height: 1.5;">
                                    Este es un mensaje automático, por favor no respondas a este correo.
                                </p>
                                <p style="margin: 10px 0 0 0; color: #999999; font-size: 12px;">
                                    2025 VibeTrip. Tu aventura comienza aquí.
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

