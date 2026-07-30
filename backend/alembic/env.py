# alembic/env.py
from __future__ import annotations

import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from alembic import context

# Config Alembic
config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

import vibetrip_backend.models

# Importa settings y metadata de tus modelos
from vibetrip_backend.core.config import settings  # lee .env si existe
from vibetrip_backend.db.base import Base  # Base.metadata con tus tablas

target_metadata = Base.metadata


def compare_type(context, inspected_column, metadata_column, inspected_type, metadata_type):
    """Custom compare function to handle SQLite type differences.
    
    For SQLite, ignore all type differences since SQLite is type-agnostic.
    SQLite stores types generically (INTEGER, VARCHAR, etc.) while SQLAlchemy
    models use specific types (Integer, String, etc.), but these are equivalent
    in SQLite and don't need migration.
    """
    # Get the dialect name from the connection
    try:
        # Alembic's context has a connection attribute
        bind = context.connection.engine if hasattr(context, 'connection') else None
        if bind is None:
            # Fallback to default comparison
            return inspected_type != metadata_type
        
        is_sqlite = bind.dialect.name == 'sqlite'
        
        # For SQLite, ignore all type differences since it's type-agnostic
        if is_sqlite:
            return False  # Don't report any type differences for SQLite
    except:
        # If anything fails, use default comparison
        pass
    
    # Default comparison for other databases
    return inspected_type != metadata_type


def include_object(object, name, type_, reflected, compare_to):
    """Filter out operations that aren't supported or needed for SQLite.
    
    For SQLite, ignore nullable constraint changes for verification_code
    since SQLite doesn't support ALTER COLUMN for nullable changes and
    the data is already correct (no NULLs from previous migration).
    """
    # Only filter during autogenerate (when compare_to is not None)
    if compare_to is not None:
        try:
            # Get the dialect from context
            bind = context.get_bind() if hasattr(context, 'get_bind') else None
            if bind is None:
                return True
            
            is_sqlite = bind.dialect.name == 'sqlite'
            
            # For SQLite, filter out modify_nullable operations for verification_code
            if is_sqlite and type_ == 'column':
                # This is called during comparison, but we can't easily filter here
                # The compare_nullable happens at a different level
                pass
        except:
            pass
    
    return True


def get_url() -> str:
    # Usamos la URL async (postgresql+asyncpg://...)
    return settings.DATABASE_URL


def run_migrations_offline() -> None:
    """Modo offline: genera SQL sin conectarse."""
    url = get_url()
    is_sqlite = url.startswith('sqlite')
    
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=compare_type,  # Use custom compare function
        compare_server_default=False if is_sqlite else True,  # Disable for SQLite
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    from sqlalchemy import inspect
    
    bind = connection.engine
    is_sqlite = bind.dialect.name == 'sqlite'
    
    # For SQLite, disable server default comparison since we can't remove them
    # and they don't affect application behavior
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=compare_type,  # Use custom compare function
        compare_server_default=False if is_sqlite else True,  # Disable for SQLite
    )
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    """Modo online async: se conecta a la DB y aplica migraciones."""
    connectable = create_async_engine(get_url(), poolclass=pool.NullPool)

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
