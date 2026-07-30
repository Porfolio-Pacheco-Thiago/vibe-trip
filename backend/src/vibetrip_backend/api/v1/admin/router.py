"""Admin router - combines all admin endpoints."""

from fastapi import APIRouter

from vibetrip_backend.api.v1.admin import owners, tourists

router = APIRouter()

# Include tourist-related admin endpoints
router.include_router(tourists.router, tags=["admin-tourists"])

# Include owner-related admin endpoints
router.include_router(owners.router, tags=["admin-owners"])
