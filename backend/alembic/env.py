import asyncio

from alembic import context

from app.db.models import Base
from app.db.session import engine


def migrate(connection):
    context.configure(connection=connection, target_metadata=Base.metadata)

    with context.begin_transaction():
        context.run_migrations()


async def run_migrations():
    async with engine.connect() as connection:
        await connection.run_sync(migrate)

    await engine.dispose()


asyncio.run(run_migrations())
