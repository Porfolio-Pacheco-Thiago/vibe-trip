from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "VibeTrip API"
    ENV: str = "dev"
    API_PREFIX: str = "/api/v1"
    JWT_SECRET: str = "change-me"
    JWT_ALG: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/dev.db"

    class Config:
        env_file = ".env"
        extra = "ignore"  # Ignore extra environment variables


settings = Settings()
