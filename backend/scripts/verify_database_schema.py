#!/usr/bin/env python3
"""
Database Schema Verification Script

This script verifies that all tables and columns defined in SQLAlchemy models
exist in the database. It reports any mismatches and optionally fixes them.

Usage:
    python scripts/verify_database_schema.py              # Check only
    python scripts/verify_database_schema.py --fix        # Check and fix
    python scripts/verify_database_schema.py --verbose    # Detailed output
"""

import asyncio
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple

# Add src to path
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from sqlalchemy import inspect, text
from sqlalchemy.ext.asyncio import create_async_engine
from vibetrip_backend.core.config import settings
from vibetrip_backend.db.base import Base

# Import all models to ensure they're registered with Base
from vibetrip_backend.models import (
    Tourist,
    Owner,
    Restaurant,
    Tour,
    ToursAgency,
    RestaurantReservation,
    TourReservation,
    Review,
    ReviewImage,
    ReviewLike,
    RestaurantImage,
    RestaurantVideo,
    RestaurantOpeningHours,
    RestaurantSlot,
    TourImage,
    TourVideo,
    TourOpeningHours,
    TourSlot,
    ToursAgencyImage,
    ToursAgencyVideo,
)


class SchemaVerifier:
    def __init__(self, fix: bool = False, verbose: bool = False):
        self.fix = fix
        self.verbose = verbose
        self.issues: List[str] = []
        self.fixes_applied: List[str] = []

    async def verify_schema(self) -> bool:
        """
        Verify database schema matches SQLAlchemy models.
        Returns True if schema is correct or was fixed, False otherwise.
        """
        print("=" * 80)
        print("DATABASE SCHEMA VERIFICATION")
        print("=" * 80)
        print(f"Database: {settings.DATABASE_URL.split('@')[-1] if '@' in settings.DATABASE_URL else 'local'}")
        print(f"Mode: {'FIX' if self.fix else 'CHECK ONLY'}")
        print("=" * 80)
        print()

        engine = create_async_engine(settings.DATABASE_URL, echo=False)

        try:
            async with engine.begin() as conn:
                # Get database dialect
                dialect_name = conn.dialect.name
                print(f"🔍 Database dialect: {dialect_name}")
                print()

                # Get expected schema from models
                expected_tables = self._get_expected_schema()

                # Get actual schema from database
                actual_tables = await self._get_actual_schema(conn)

                # Compare schemas
                await self._compare_schemas(conn, expected_tables, actual_tables, dialect_name)

        except Exception as e:
            print(f"❌ Error connecting to database: {e}")
            return False
        finally:
            await engine.dispose()

        # Report results
        print()
        print("=" * 80)
        print("VERIFICATION RESULTS")
        print("=" * 80)

        if not self.issues:
            print("✅ All tables and columns exist correctly!")
            return True

        print(f"⚠️  Found {len(self.issues)} issue(s):")
        for issue in self.issues:
            print(f"   - {issue}")

        if self.fix and self.fixes_applied:
            print()
            print(f"🔧 Applied {len(self.fixes_applied)} fix(es):")
            for fix in self.fixes_applied:
                print(f"   - {fix}")
            print()
            print("✅ Schema has been updated!")
            return True
        elif self.fix:
            print()
            print("❌ Could not apply fixes automatically")
            print("   Please run migrations manually: alembic upgrade head")
            return False
        else:
            print()
            print("ℹ️  Run with --fix to apply corrections")
            return False

    def _get_expected_schema(self) -> Dict[str, Dict[str, any]]:
        """Get expected schema from SQLAlchemy models."""
        expected = {}

        for table_name, table in Base.metadata.tables.items():
            columns = {}
            for column in table.columns:
                columns[column.name] = {
                    'type': str(column.type),
                    'nullable': column.nullable,
                    'primary_key': column.primary_key,
                }
            expected[table_name] = columns

        return expected

    async def _get_actual_schema(self, conn) -> Dict[str, Set[str]]:
        """Get actual schema from database."""
        inspector = inspect(conn.sync_connection)
        actual = {}

        for table_name in inspector.get_table_names():
            columns = set()
            for column in inspector.get_columns(table_name):
                columns.add(column['name'])
            actual[table_name] = columns

        return actual

    async def _compare_schemas(
        self,
        conn,
        expected: Dict[str, Dict[str, any]],
        actual: Dict[str, Set[str]],
        dialect_name: str
    ):
        """Compare expected and actual schemas."""

        # Check for missing tables
        expected_tables = set(expected.keys())
        actual_tables = set(actual.keys())

        missing_tables = expected_tables - actual_tables
        extra_tables = actual_tables - expected_tables

        if missing_tables:
            print("⚠️  Missing tables:")
            for table in sorted(missing_tables):
                print(f"   - {table}")
                self.issues.append(f"Missing table: {table}")

        if extra_tables and self.verbose:
            print("ℹ️  Extra tables (not in models):")
            for table in sorted(extra_tables):
                if table != 'alembic_version':  # Ignore alembic version table
                    print(f"   - {table}")

        # Check for missing columns in existing tables
        for table_name in sorted(expected_tables & actual_tables):
            expected_cols = set(expected[table_name].keys())
            actual_cols = actual[table_name]

            missing_cols = expected_cols - actual_cols
            extra_cols = actual_cols - expected_cols

            if missing_cols:
                print(f"⚠️  Table '{table_name}' missing columns:")
                for col in sorted(missing_cols):
                    col_info = expected[table_name][col]
                    print(f"   - {col} ({col_info['type']}, nullable={col_info['nullable']})")
                    self.issues.append(f"Table '{table_name}' missing column: {col}")

                    # Try to fix if requested
                    if self.fix:
                        await self._add_missing_column(
                            conn, table_name, col, col_info, dialect_name
                        )

            if extra_cols and self.verbose:
                print(f"ℹ️  Table '{table_name}' has extra columns:")
                for col in sorted(extra_cols):
                    print(f"   - {col}")

        if not self.issues and not missing_tables:
            print("✅ All expected tables and columns exist")

    async def _add_missing_column(
        self,
        conn,
        table_name: str,
        column_name: str,
        column_info: dict,
        dialect_name: str
    ):
        """Add a missing column to the database."""
        try:
            # Map SQLAlchemy types to SQL types
            type_str = column_info['type']

            # Simplify type mapping
            if 'VARCHAR' in type_str or 'String' in type_str:
                # Extract length if present
                if '(' in type_str:
                    sql_type = type_str.split('(')[0] + type_str.split('(')[1].split(')')[0] + ')'
                    if 'VARCHAR' not in sql_type:
                        sql_type = f"VARCHAR({type_str.split('(')[1].split(')')[0]})"
                else:
                    sql_type = "VARCHAR(255)"
            elif 'INTEGER' in type_str:
                sql_type = "INTEGER"
            elif 'TEXT' in type_str:
                sql_type = "TEXT"
            elif 'DATE' in type_str and 'TIME' not in type_str:
                sql_type = "DATE"
            elif 'TIME' in type_str and 'DATE' not in type_str:
                sql_type = "TIME"
            elif 'DATETIME' in type_str:
                sql_type = "TIMESTAMP" if dialect_name == 'postgresql' else "DATETIME"
            elif 'BOOLEAN' in type_str:
                sql_type = "BOOLEAN"
            else:
                sql_type = "VARCHAR(255)"  # Default fallback

            # Build ALTER TABLE statement
            nullable = "NULL" if column_info['nullable'] else "NOT NULL"
            default = ""

            # Add default values for NOT NULL columns to avoid errors with existing data
            if not column_info['nullable']:
                if 'VARCHAR' in sql_type or 'TEXT' in sql_type:
                    default = " DEFAULT ''"
                elif 'INTEGER' in sql_type:
                    default = " DEFAULT 0"
                elif 'BOOLEAN' in sql_type:
                    default = " DEFAULT FALSE"
                elif 'DATE' in sql_type or 'TIME' in sql_type or 'DATETIME' in sql_type:
                    default = " DEFAULT CURRENT_TIMESTAMP"

            sql = f"ALTER TABLE {table_name} ADD COLUMN {column_name} {sql_type}{default} {nullable}"

            print(f"   🔧 Adding column: {sql}")
            await conn.execute(text(sql))

            self.fixes_applied.append(f"Added column {table_name}.{column_name}")

        except Exception as e:
            print(f"   ❌ Failed to add column {table_name}.{column_name}: {e}")
            self.issues.append(f"Failed to add column {table_name}.{column_name}: {e}")


async def main():
    """Main entry point."""
    import argparse

    parser = argparse.ArgumentParser(description="Verify database schema matches models")
    parser.add_argument("--fix", action="store_true", help="Apply fixes for missing columns")
    parser.add_argument("--verbose", "-v", action="store_true", help="Verbose output")

    args = parser.parse_args()

    verifier = SchemaVerifier(fix=args.fix, verbose=args.verbose)
    success = await verifier.verify_schema()

    sys.exit(0 if success else 1)


if __name__ == "__main__":
    asyncio.run(main())
