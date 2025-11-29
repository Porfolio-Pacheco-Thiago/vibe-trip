from fastapi import APIRouter

from vibetrip_backend.api.v1 import (
    auth,
    health,
    owner,
    owner_notifications,
    owner_statistics,
    restaurant_images,
    restaurant_reservations,
    restaurant_videos,
    restaurants,
    reviews,
    tour_images,
    tour_videos,
    tour_reservations,
    tourist_notifications,
    tourists,
    tours,
    tours_agencies,
    tours_agency_images,
    tours_agency_videos,
    trending
)
from vibetrip_backend.api.v1.admin import router as admin_router

api_router = APIRouter()

api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])
api_router.include_router(tourists.router, prefix="/tourists", tags=["tourists"])
api_router.include_router(owner.router, prefix="/owners", tags=["owners"])
api_router.include_router(owner_statistics.router, prefix="/owners", tags=["owner-statistics"])
api_router.include_router(
    restaurants.router, prefix="/restaurants", tags=["restaurants"]
)
api_router.include_router(
    restaurant_images.router, prefix="/restaurants", tags=["restaurant-images"]
)
api_router.include_router(
    restaurant_videos.router, prefix="/restaurants", tags=["restaurant-videos"]
)
api_router.include_router(
    restaurant_reservations.router, prefix="/restaurants", tags=["restaurant-reservations"]
)
api_router.include_router(
    tours_agencies.router, prefix="/tours-agencies", tags=["tours-agencies"]
)
api_router.include_router(
    tours_agency_images.router, prefix="/tours-agencies", tags=["tours-agency-images"]
)
api_router.include_router(
    tours_agency_videos.router, prefix="/tours-agencies", tags=["tours-agency-videos"]
)
api_router.include_router(tours.router, prefix="/tours", tags=["tours"])
api_router.include_router(
    tour_images.router, prefix="/tours", tags=["tour-images"]
)
api_router.include_router(
    tour_videos.router, prefix="/tours", tags=["tour-videos"]
)
api_router.include_router(tour_reservations.router, prefix="/tours", tags=["tour-reservations"])
api_router.include_router(reviews.router, tags=["reviews"])
api_router.include_router(
    tourist_notifications.router, prefix="/tourists", tags=["tourist-notifications"]
)
api_router.include_router(
    owner_notifications.router, prefix="/establishments", tags=["owner-notifications"]
)

api_router.include_router(trending.router, tags=["trending"])
