from contextlib import asynccontextmanager

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles

from vibetrip_backend.api.v1.router import api_router
from vibetrip_backend.core.config import settings
from vibetrip_backend.db.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        async with engine.begin() as conn:
            await conn.run_sync(lambda _: None)
        print("----Database connection OK----")
        print("DATABASE_URL REAL:", settings.DATABASE_URL)
    except Exception as e:
        print(f"!!!!Database connection failed: {e}!!!!")
        raise e
    yield
    await engine.dispose()
    print("---- Database engine disposed ----")


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# Create data directory for SQLite database if it doesn't exist
os.makedirs("data", exist_ok=True)

# Create uploads directory structure if it doesn't exist
# Note: These directories are NOT in git (.gitignore) and must be created at runtime
# Subdirectories (restaurants, tours, tour_agencies, owners, reviews) are created
# dynamically by the storage module when needed
UPLOADS_DIR = "uploads"
try:
    os.makedirs(UPLOADS_DIR, exist_ok=True)
except PermissionError:
    # Directory might already exist or be created by Docker
    pass

# Mount uploads directory to serve static files
app.mount(f"/{UPLOADS_DIR}", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# Configure CORS based on environment
if settings.CORS_ORIGINS:
    # Use specific origins from environment variable
    # Split by comma and strip whitespace
    allowed_origins = [origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()]
    allow_credentials = settings.CORS_ALLOW_CREDENTIALS
else:
    # Allow all origins (development mode)
    allowed_origins = ["*"]
    allow_credentials = False  # Must be False with wildcard

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=allow_credentials,
    allow_methods=["*"],  # Allow all HTTP methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],  # Allow all headers
    expose_headers=["*"],  # Expose all headers to the frontend
)

app.include_router(api_router, prefix=settings.API_PREFIX)
