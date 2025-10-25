#!/bin/bash
set -e

echo "🚀 Starting VibeTrip Backend..."

# Set environment variables
export PYTHONPATH=/app/src

# Use DATABASE_URL from environment (required in .env)
# Force SQLite to use Docker volume path
export DATABASE_URL="sqlite+aiosqlite:///./data/dev.db"

echo "📊 Database URL: $DATABASE_URL"
echo "📊 Creating database tables from current models..."
python -c "
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from vibetrip_backend.db.base import Base
from vibetrip_backend.models import *

async def create_tables():
    engine = create_async_engine('$DATABASE_URL')
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await engine.dispose()
    print('✅ Database tables created successfully')

asyncio.run(create_tables())
"

echo "✅ Database setup completed"

echo "🌐 Starting FastAPI server..."
exec uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000 --reload
