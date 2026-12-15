from src.config.settings import settings
from src.db.base import Base
from src.db.session import engine
from contextlib import asynccontextmanager


from fastapi import FastAPI
from src.modules.user import api

import  src.modules.user.models

@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时：创建表
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    # 关闭时：清理资源
    await engine.dispose()


# 初始化FastApi

app = FastAPI(
    lifespan=lifespan,
    title=settings.app.name,
    debug=settings.app.debug,
)

@app.get("/health", summary="健康检测接口",tags=["health"])
async def health():
    return {"status": "ok"}

app.include_router(api.API_ROUTER)


