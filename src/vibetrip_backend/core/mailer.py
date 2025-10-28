from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from pydantic import EmailStr
from typing import List
import aiosmtplib
from fastapi import HTTPException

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
    # SUPPRESS_SEND=True
)

async def send_email(to_email: str, subject: str, body: str):
    message = MessageSchema(
        subject=subject,
        recipients=[to_email],
        body=body,
        subtype="plain"
    )
    fm = FastMail(conf)
    try:
        await fm.send_message(message)
    except aiosmtplib.errors.SMTPException as e:
        # Aquí detectamos si no se pudo enviar
        raise HTTPException(
            status_code=400,
            detail=f"No se pudo enviar el email a {to_email}. Error: {str(e)}"
        )