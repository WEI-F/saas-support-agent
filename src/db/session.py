from collections.abc import AsyncIterator
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from src.config.settings import settings

# 创建engine
engine = create_async_engine(
    url=settings.database_url,
    echo=True,
    pool_size=10,
    max_overflow=10
)

# 创建session
SessionFactory = async_sessionmaker(autocommit=False, autoflush=False, bind=engine)

async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionFactory() as session:
        yield session


