import uvicorn

from src.config.settings import settings
from contextlib import asynccontextmanager
from fastapi import FastAPI
from src.modules.user import api
from src.core.logging import configure_logging,get_logger
from src.db.base import Base
from src.db.session import engine
from src.modules.user.models import User

configure_logging(settings.logging.level)
logger = get_logger(__name__)

# 初始化生命周钩子
@asynccontextmanager
async def lifespan(app: FastAPI):
    from src.db.session import check_database,close_database
    try:
        # 导入数据库管理函数，初始化
        await check_database()
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        yield
    finally:
        # 关闭数据库连接池
        await close_database()


# 初始化FastApi

app = FastAPI(
    lifespan=lifespan,
    title=settings.app.name,
    debug=settings.app.debug,
)

@app.get("/health", summary="健康检测接口",tags=["health"])
async def health():
    logger.info("系统环境健康")
    return {"status": "ok"}

app.include_router(api.API_ROUTER)


if __name__ == "__main__":
    uvicorn.run(
        "src.main:app",
        host=settings.app.host,
        port=settings.app.port,
        reload=True,
    )