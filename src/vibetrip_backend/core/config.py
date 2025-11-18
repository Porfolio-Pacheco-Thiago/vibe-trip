from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    model_config = ConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "VibeTrip API"
    ENV: str = "dev"
    API_PREFIX: str = "/api/v1"
    JWT_SECRET: str = "change-me"
    JWT_ALG: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/dev.db"

    # CORS Configuration
    # Comma-separated list of allowed origins (e.g., "http://localhost:3000,https://example.com")
    # If empty or not set, allows all origins (*)
    CORS_ORIGINS: str = ""
    CORS_ALLOW_CREDENTIALS: bool = (
        False  # Set to True if you need cookies/auth headers (requires specific origins)
    )

    # Master Verification Code
    # A secret 6-digit code that works for all account verifications
    # If not set, master key verification is disabled
    MASTER_VERIFICATION_CODE: str = "123456"


settings = Settings()
