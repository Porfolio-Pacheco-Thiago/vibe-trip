"""Admin router - combines all admin endpoints."""

from fastapi import APIRouter

from vibetrip_backend.api.v1.admin import tourists

router = APIRouter()

# Include tourist-related admin endpoints
router.include_router(tourists.router, tags=["admin-tourists"])
