from contextlib import asynccontextmanager

from fastapi import FastAPI

from vibetrip_backend.api.v1.router import api_router
from vibetrip_backend.core.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    # TODO: Inicializar DB, cache, etc.
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)
app.include_router(api_router, prefix=settings.API_PREFIX)
