"""
Alembic environment for async SQLAlchemy.

This file is executed by ``alembic`` CLI commands (``upgrade``, ``revision``,
``autogenerate``). It does two important things:

1. Injects our runtime ``DATABASE_URL`` from ``app.core.config`` so that
   ``alembic.ini`` stays environment-agnostic (can be committed safely).

2. Points ``target_metadata`` at ``Base.metadata`` so ``--autogenerate`` can
   diff our ORM models against the live schema and emit migrations.

The model-import side-effect (``from app.models import Base``) is critical —
it registers every ORM class onto ``Base.metadata``; without it autogenerate
would produce empty migrations.
"""

import asyncio
import sys
from logging.config import fileConfig
from pathlib import Path

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

# ---------------------------------------------------------------------------
# Make the project importable when alembic is launched from the backend root.
# Alembic rewrites ``sys.path`` to the migrations folder, so we have to put
# the project root (parent of ``alembic/``) back on the path ourselves.
# ---------------------------------------------------------------------------
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# ---------------------------------------------------------------------------
# App bootstrap — load settings + register models against Base.metadata.
# ---------------------------------------------------------------------------
from app.core.config import settings  # noqa: E402
from app.models import Base  # noqa: E402,F401 — imports register models onto Base

# Alembic Config object (reads from alembic.ini).
config = context.config

# Inject the DB URL dynamically so we never duplicate it in alembic.ini.
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)

# Configure Python logging from the [loggers] sections of alembic.ini.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

#: The metadata object autogenerate compares against the live DB.
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations without a live DB connection.

    Emits raw SQL to stdout — useful for code review and for generating
    a migration bundle that DBAs apply manually.
    """
    context.configure(
        url=settings.DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    """Synchronous inner body executed inside ``connection.run_sync``.

    The runtime database is Postgres (Supabase), so we don't need
    ``render_as_batch`` — that flag existed purely to emulate ALTER
    TABLE for SQLite, which we no longer target.
    """
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
    )
    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    """Build an async engine, open a connection, run the migration body."""
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


def run_migrations_online() -> None:
    """Entry point for ``alembic upgrade`` against a live database."""
    asyncio.run(run_async_migrations())


# Alembic decides offline vs online based on the --sql flag.
if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
