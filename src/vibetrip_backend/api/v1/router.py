from fastapi import APIRouter

from vibetrip_backend.api.v1 import auth, establishments, tourists, activity, establishment_opening_hours

api_router = APIRouter()

@api_router.get("/health")
def health_check():
    return {"status": "ok"}

api_router.include_router(activity.router, prefix="/activities", tags=["activities"]) 
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(tourists.router, prefix="/tourists", tags=["tourists"])
api_router.include_router(establishments.router, prefix="/establishments", tags=["establishments"])
api_router.include_router(establishment_opening_hours.router, prefix="/establishment-opening-hours", tags=["establishment-opening-hours"])
