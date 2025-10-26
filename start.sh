#!/bin/bash
set -e

echo "🚀 Starting VibeTrip Backend..."

# Set environment variables
export PYTHONPATH=/app/src

# Use DATABASE_URL from environment (required in .env)
# For SQLite in Docker, ensure it uses the volume path
if [[ "$DATABASE_URL" == *"sqlite+aiosqlite:///./dev.db"* ]]; then
    export DATABASE_URL="sqlite+aiosqlite:///./data/dev.db"
fi

echo "📊 Database URL: $DATABASE_URL"
echo "📊 Creating database tables from current models..."
python -c "
import asyncio
import sys
from sqlalchemy.ext.asyncio import create_async_engine
from vibetrip_backend.db.base import Base
from vibetrip_backend.models import *

async def create_tables():
    try:
        print(f'Connecting to: $DATABASE_URL')
        engine = create_async_engine('$DATABASE_URL')
        async with engine.begin() as conn:
            print('Creating database tables...')
            await conn.run_sync(Base.metadata.create_all)
            print('✅ Database tables created successfully')
        await engine.dispose()
    except Exception as e:
        print(f'❌ Database creation failed: {e}')
        sys.exit(1)

asyncio.run(create_tables())
"

echo "✅ Database setup completed"

echo "🌐 Starting FastAPI server..."
exec uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000 --reload
