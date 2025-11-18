#!/usr/bin/env python3
"""Quick script to inspect database schema"""
import sqlite3
import sys

db_path = sys.argv[1] if len(sys.argv) > 1 else "./data/dev.db"

conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Get all tables
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [row[0] for row in cursor.fetchall()]

print(f"Database: {db_path}")
print(f"Total tables: {len(tables)}")
print()

for table in tables:
    if table == 'alembic_version':
        continue

    print(f"=== {table} ===")
    cursor.execute(f"PRAGMA table_info({table})")
    columns = cursor.fetchall()

    for col in columns:
        col_id, name, col_type, notnull, default_val, pk = col
        nullable = "NULL" if not notnull else "NOT NULL"
        pk_str = " PRIMARY KEY" if pk else ""
        default_str = f" DEFAULT {default_val}" if default_val else ""
        print(f"  {name}: {col_type} {nullable}{pk_str}{default_str}")
    print()

conn.close()
