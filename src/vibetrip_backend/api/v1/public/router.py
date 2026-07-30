"""Public router - combines all public endpoints."""

from fastapi import APIRouter

from vibetrip_backend.api.v1.public import (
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
    trending,
)

router = APIRouter()

router.include_router(health.router, tags=["health"])
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(tourists.router, prefix="/tourists", tags=["tourists"])
router.include_router(owner.router, prefix="/owners", tags=["owners"])
router.include_router(owner_statistics.router, prefix="/owners", tags=["owner-statistics"])
router.include_router(
    restaurants.router, prefix="/restaurants", tags=["restaurants"]
)
router.include_router(
    restaurant_images.router, prefix="/restaurants", tags=["restaurant-images"]
)
router.include_router(
    restaurant_videos.router, prefix="/restaurants", tags=["restaurant-videos"]
)
router.include_router(
    restaurant_reservations.router, prefix="/restaurants", tags=["restaurant-reservations"]
)
router.include_router(
    tours_agencies.router, prefix="/tours-agencies", tags=["tours-agencies"]
)
router.include_router(
    tours_agency_images.router, prefix="/tours-agencies", tags=["tours-agency-images"]
)
router.include_router(
    tours_agency_videos.router, prefix="/tours-agencies", tags=["tours-agency-videos"]
)
router.include_router(tours.router, prefix="/tours", tags=["tours"])
router.include_router(
    tour_images.router, prefix="/tours", tags=["tour-images"]
)
router.include_router(
    tour_videos.router, prefix="/tours", tags=["tour-videos"]
)
router.include_router(tour_reservations.router, prefix="/tours", tags=["tour-reservations"])
router.include_router(reviews.router, tags=["reviews"])
router.include_router(
    tourist_notifications.router, prefix="/tourists", tags=["tourist-notifications"]
)
router.include_router(
    owner_notifications.router, prefix="/establishments", tags=["owner-notifications"]
)
router.include_router(trending.router, tags=["trending"])
