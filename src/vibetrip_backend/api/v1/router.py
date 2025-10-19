from fastapi import APIRouter

from . import auth
from . import activity

api_router = APIRouter()
api_router.include_router(activity.router, prefix="/activities", tags=["activities"]) 
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])