from contextlib import asynccontextmanager

from fastapi import FastAPI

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
app.include_router(api_router, prefix=settings.API_PREFIX)
