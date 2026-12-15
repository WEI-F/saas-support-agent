from typing import Annotated

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from src.db.session import get_session

# 创建数据session依赖项
SessionDps = Annotated[AsyncSession, Depends(get_session)]

# token依赖项
tokenDps = Annotated[OAuth2PasswordBearer, Depends(get_session)]