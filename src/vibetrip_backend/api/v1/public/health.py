from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from vibetrip_backend.db.session import get_session

router = APIRouter()


@router.get(
    "/health",
    summary="Health check endpoint",
    description="Check if the API and database are healthy"
)
async def health_check(db: AsyncSession = Depends(get_session)):
    """
    Health check endpoint that verifies:
    - API is running
    - Database connection is working
    """
    try:
        # Test database connection
        await db.execute(text("SELECT 1"))
        
        return {
            "status": "healthy",
            "message": "API and database are working correctly",
            "database": "connected"
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "message": f"Database connection failed: {str(e)}",
            "database": "disconnected"
        }
