import uvicorn
from starlette.responses import JSONResponse

from src.core.exceptions import BaseAppException
from src.config.settings import settings
from contextlib import asynccontextmanager
from fastapi import FastAPI,Request
from src.modules.user import api as user_api
from src.modules.chat_threads import api as chat_threads_api
from src.test import testApi
from src.core.logging import configure_logging,get_logger

configure_logging(settings.logging.level)
logger = get_logger(__name__)

# 初始化生命周钩子
@asynccontextmanager
async def lifespan(app: FastAPI):
    from src.db.session import check_database,close_database
    try:
        # 导入数据库管理函数，初始化
        await check_database()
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

# 系统健康检测接口
@app.get("/health", summary="健康检测接口",tags=["health"])
async def health():
    logger.info("系统环境健康")
    return {"status": "ok"}

# 业务路由
app.include_router(user_api.API_ROUTER)
app.include_router(testApi.API_ROUTER)
app.include_router(chat_threads_api.API_ROUTER)

# 全局异常处理
@app.exception_handler(BaseAppException)
async def exception_handler(request: Request,exc: BaseAppException):
    logger.error(f"处理异常，请求路径:{request.url}，异常信息:{exc}")
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.status_code,
            "message": exc.message,
        }
    )

if __name__ == "__main__":
    uvicorn.run(
        "src.main:app",
        host=settings.app.host,
        port=settings.app.port,
        reload=True,
    )