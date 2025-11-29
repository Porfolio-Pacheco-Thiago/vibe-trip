"""API v1 router - combines admin and public routers."""

from fastapi import APIRouter

from vibetrip_backend.api.v1.admin import router as admin_router
from vibetrip_backend.api.v1.public import router as public_router

api_router = APIRouter()

# Include admin endpoints under /admin prefix
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])

# Include all public endpoints (no prefix - they define their own prefixes)
api_router.include_router(public_router)
