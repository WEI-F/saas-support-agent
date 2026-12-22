import uuid
from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core import security
from src.core.security import oauth2_scheme
from src.modules.user.models import User
from src.db.session import get_session

# 数据session依赖项
SessionDps = Annotated[AsyncSession, Depends(get_session)]

# 当前用户依赖项
async def get_current_user(
        token: Annotated[str,Depends(oauth2_scheme)],
        session: SessionDps
)->User:
    payload = security.decode_access_token(token)
    sub = payload.get("sub")
    if sub is None:
        raise HTTPException(status_code=401,detail="无效的凭证")
    try:
        user_id = uuid.UUID(sub)
    except ValueError:
        raise HTTPException(status_code=401,detail="无效的凭证")
    user = await session.scalar(select(User).where(User.id == user_id))
    if user is None:
        raise HTTPException(status_code=401,detail="用户不存在")
    return user

CurrentUserDps =Annotated[User, Depends(get_current_user)]
