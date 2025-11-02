#!/bin/bash
set -e

echo "🚀 Starting VibeTrip Backend..."

# Set environment variables
export PYTHONPATH=/app/src

# Use DATABASE_URL from environment (required in .env)
# For SQLite with relative paths, convert to absolute path
if [[ "$DATABASE_URL" == *"sqlite+aiosqlite:///."* ]]; then
    # Extract the relative path after sqlite+aiosqlite:///
    RELATIVE_PATH="${DATABASE_URL#sqlite+aiosqlite:///}"
    # Get absolute path from current working directory
    ABSOLUTE_PATH="$(cd "$(dirname "$RELATIVE_PATH")" 2>/dev/null && pwd)/$(basename "$RELATIVE_PATH")"
    # If the directory doesn't exist yet, construct absolute path manually
    if [[ ! -f "$ABSOLUTE_PATH" ]]; then
        ABSOLUTE_PATH="$(pwd)/${RELATIVE_PATH#./}"
    fi
    export DATABASE_URL="sqlite+aiosqlite:///${ABSOLUTE_PATH}"
    echo "📊 Converted relative SQLite path to absolute: $ABSOLUTE_PATH"
fi

# For PostgreSQL, ensure it uses the async driver
if [[ "$DATABASE_URL" == postgresql://* ]]; then
    export DATABASE_URL="${DATABASE_URL/postgresql:/postgresql+asyncpg:}"
fi

echo "📊 Database URL: $DATABASE_URL"
echo "📊 Creating database tables from current models..."
python -c "
import os
import asyncio
import sys
from sqlalchemy.ext.asyncio import create_async_engine
from vibetrip_backend.db.base import Base
from vibetrip_backend.models import *

# Set the environment variable for the settings
os.environ['DATABASE_URL'] = '$DATABASE_URL'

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

echo "📁 Ensuring upload directories exist..."
mkdir -p /app/uploads/establishments /app/uploads/activities
echo "✅ Upload directories ready"

echo "🌐 Starting FastAPI server..."
# Ensure DATABASE_URL is set for the main application
export DATABASE_URL="$DATABASE_URL"

# Only use --reload in development, not in production/Docker
# --reload creates multiple processes that can interfere with graceful shutdown
if [ "${ENV:-dev}" = "dev" ]; then
    echo "🔧 Running in development mode with auto-reload"
    exec python -m uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000 --reload
else
    echo "🚀 Running in production mode"
    exec python -m uvicorn vibetrip_backend.main:app --host 0.0.0.0 --port 8000
fi
