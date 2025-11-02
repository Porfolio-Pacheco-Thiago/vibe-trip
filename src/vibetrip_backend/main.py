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
    except Exception as e:
        print(f"!!!!Database connection failed: {e}!!!!")
        raise e
    yield
    await engine.dispose()
    print("---- Database engine disposed ----")


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# Create uploads directory structure if it doesn't exist
# Note: These directories are NOT in git (.gitignore) and must be created at runtime
UPLOADS_DIR = "uploads"
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(f"{UPLOADS_DIR}/establishments", exist_ok=True)
os.makedirs(f"{UPLOADS_DIR}/activities", exist_ok=True)

# Mount uploads directory to serve static files
app.mount(f"/{UPLOADS_DIR}", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# Middleware CORS para permitir peticiones desde el frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # O reemplaza por ["http://localhost:3000"] si quieres restringir
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_PREFIX)
