#!/usr/bin/env python3
"""Check production database schema"""
import asyncio
import asyncpg

async def main():
    # Connect to production database
    conn = await asyncpg.connect(
        host='92.112.176.144',
        port=5432,
        user='appuser',
        password='password',
        database='db'
    )

    print("✅ Connected to production database\n")

    # Check current migration version
    try:
        version = await conn.fetchval("SELECT version_num FROM alembic_version")
        print(f"📊 Current migration version: {version}\n")
    except Exception as e:
        print(f"⚠️  Could not get migration version: {e}\n")

    # Check restaurant_reservation table
    print("=== restaurant_reservation table ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = 'restaurant_reservation'
        ORDER BY ordinal_position
    """)

    if columns:
        for col in columns:
            nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
            default = f" DEFAULT {col['column_default']}" if col['column_default'] else ""
            print(f"  {col['column_name']}: {col['data_type']} {nullable}{default}")
    else:
        print("  ⚠️  Table not found!")

    print()

    # Check tour_reservation table
    print("=== tour_reservation table ===")
    columns = await conn.fetch("""
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = 'tour_reservation'
        ORDER BY ordinal_position
    """)

    if columns:
        for col in columns:
            nullable = "NULL" if col['is_nullable'] == 'YES' else "NOT NULL"
            default = f" DEFAULT {col['column_default']}" if col['column_default'] else ""
            print(f"  {col['column_name']}: {col['data_type']} {nullable}{default}")
    else:
        print("  ⚠️  Table not found!")

    print()

    # List all tables
    print("=== All tables in database ===")
    tables = await conn.fetch("""
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
        ORDER BY tablename
    """)
    for table in tables:
        print(f"  - {table['tablename']}")

    await conn.close()

if __name__ == "__main__":
    asyncio.run(main())
