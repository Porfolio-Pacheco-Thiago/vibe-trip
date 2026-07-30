#!/usr/bin/env python3
"""Check production database schema - synchronous version"""
import psycopg2

conn = psycopg2.connect(
    host='92.112.176.144',
    port=5432,
    user='appuser',
    password='password',
    database='db'
)

print("✅ Connected to production database\n")

cur = conn.cursor()

# Check current migration version
try:
    cur.execute("SELECT version_num FROM alembic_version")
    version = cur.fetchone()
    if version:
        print(f"📊 Current migration version: {version[0]}\n")
except Exception as e:
    print(f"⚠️  Could not get migration version: {e}\n")

# Check restaurant_reservation table
print("=== restaurant_reservation table ===")
cur.execute("""
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'restaurant_reservation'
    ORDER BY ordinal_position
""")

columns = cur.fetchall()
if columns:
    for col in columns:
        nullable = "NULL" if col[2] == 'YES' else "NOT NULL"
        default = f" DEFAULT {col[3]}" if col[3] else ""
        print(f"  {col[0]}: {col[1]} {nullable}{default}")
else:
    print("  ⚠️  Table not found!")

print()

# Check for missing columns specifically
missing_columns = []
existing_column_names = [col[0] for col in columns]
required_columns = ['first_name', 'last_name', 'email', 'phone', 'special_requests']

for req_col in required_columns:
    if req_col not in existing_column_names:
        missing_columns.append(req_col)

if missing_columns:
    print(f"❌ Missing columns in restaurant_reservation: {', '.join(missing_columns)}")
else:
    print("✅ All required columns exist in restaurant_reservation")

print()

# Check tour_reservation table
print("=== tour_reservation table ===")
cur.execute("""
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'tour_reservation'
    ORDER BY ordinal_position
""")

columns = cur.fetchall()
if columns:
    for col in columns:
        nullable = "NULL" if col[2] == 'YES' else "NOT NULL"
        default = f" DEFAULT {col[3]}" if col[3] else ""
        print(f"  {col[0]}: {col[1]} {nullable}{default}")
else:
    print("  ⚠️  Table not found!")

print()

# Check for missing columns in tour_reservation
existing_column_names = [col[0] for col in columns]
missing_columns = []

for req_col in required_columns:
    if req_col not in existing_column_names:
        missing_columns.append(req_col)

if missing_columns:
    print(f"❌ Missing columns in tour_reservation: {', '.join(missing_columns)}")
else:
    print("✅ All required columns exist in tour_reservation")

cur.close()
conn.close()
