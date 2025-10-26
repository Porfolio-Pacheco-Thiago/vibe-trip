
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine

async def main():
    db_url = "sqlite+aiosqlite:////home/muribe/CursorProjects/vibetrip-backend/dev.db"
    engine = create_async_engine(db_url)
    try:
        async with engine.connect() as connection:
            print("Connection successful!")
    except Exception as e:
        print(f"Connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(main())
