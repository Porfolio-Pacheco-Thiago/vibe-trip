import os

import aiosmtplib
from fastapi import HTTPException
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema

conf = ConnectionConfig(
    MAIL_USERNAME="vibetrip25@gmail.com",
    MAIL_PASSWORD="tuet mlmc riji zkut",
    MAIL_FROM="vibetrip25@gmail.com",
    MAIL_PORT=587,
    MAIL_SERVER="smtp.gmail.com",
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True,
    SUPPRESS_SEND=os.getenv("SUPPRESS_SEND", "false").lower() == "true",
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

