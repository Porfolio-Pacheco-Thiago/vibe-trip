from fastapi import APIRouter

from vibetrip_backend.api.v1 import (
    activity,
    activity_videos,
    activity_images,
    auth,
    establishment_images,
    establishment_opening_hours,
    establishment_videos,
    establishments,
    health,
    owner,
    restaurant_images,
    restaurant_opening_hours,
    restaurant_videos,
    restaurants,
    tourists,
    tours,
    tours_agencies,
)

api_router = APIRouter()

api_router.include_router(health.router, tags=["health"])
api_router.include_router(activity.router, prefix="/activities", tags=["activities"]) 
api_router.include_router(activity_images.router, prefix="/activities", tags=["activity-images"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(tourists.router, prefix="/tourists", tags=["tourists"])
api_router.include_router(owner.router, prefix="/owners", tags=["owners"])
api_router.include_router(restaurants.router, prefix="/restaurants", tags=["restaurants"])
api_router.include_router(restaurant_images.router, prefix="/restaurants", tags=["restaurant-images"])
api_router.include_router(restaurant_videos.router, prefix="/restaurants", tags=["restaurant-videos"])
api_router.include_router(restaurant_opening_hours.router, prefix="/restaurant-opening-hours", tags=["restaurant-opening-hours"])
api_router.include_router(tours_agencies.router, prefix="/tours-agencies", tags=["tours-agencies"])
api_router.include_router(tours.router, prefix="/tours", tags=["tours"])
api_router.include_router(establishments.router, prefix="/establishments", tags=["establishments"])
api_router.include_router(establishment_opening_hours.router, prefix="/establishment-opening-hours", tags=["establishment-opening-hours"])
api_router.include_router(establishment_images.router, prefix="/establishments", tags=["establishment-images"])
api_router.include_router(establishment_videos.router, prefix="/establishments", tags=["establishment-videos"])
api_router.include_router(activity_videos.router, prefix="/activities", tags=["activity-videos"])
