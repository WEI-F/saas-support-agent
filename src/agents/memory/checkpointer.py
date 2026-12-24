from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from src.main import logger
from src.config.settings import settings

# 创建checkpoint专用连接池
checkpoint_pool = AsyncConnectionPool(
    conninfo=settings.db.checkpoint_url,
    min_size=1,
    max_size=5,
    kwargs={
        "autocommit": True,
        "prepare_threshold":0,
        "row_factory":dict_row
    },
    open=False,
)

async def init_checkpointer()->AsyncPostgresSaver:
    """初始化checkpointer"""

    # 初始化连接池
    await checkpoint_pool.open(wait=True,timeout=10)

    # 创建checkpointer
    checkpointer = AsyncPostgresSaver(checkpoint_pool)
    await checkpointer.setup()

    logger.info("Checkpointer 初始化成功")
    return checkpointer

async def close_checkpointer() -> None:
    """关闭checkpointer连接池"""
    await checkpoint_pool.close()
    logger.info("Checkpointer已关闭")