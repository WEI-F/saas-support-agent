from typing import List

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.security import hash_password
from src.modules.user.models import User
from src.modules.user.repositories import UserRepository
from src.modules.user.schemas import UserCreate

class UserService:
    def __init__(self, session: AsyncSession, repo: UserRepository | None = None):
        self.session = session
        self.repo = repo if repo else UserRepository(session)

    async def create_user(self, user: UserCreate) -> User:
        email = user.email
        username = user.username

        # 查重
        if await self.repo.get_by_email(email) is not None:
            raise HTTPException(status_code=400, detail="邮箱已被注册")

        if await self.repo.get_by_username(username) is not None:
            raise HTTPException(status_code=400, detail="用户名已存在")

        user = User(
            email = email,
            password = hash_password(user.password),
            username = username
        )

        self.repo.add(user)

        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise HTTPException(status_code=400, detail=str(exc))

        await self.session.refresh(user)
        return user

    async def get_all_users(self,skip:int = 0,limit:int = 100) -> List[User] | None:

        return await self.repo.get_all_users(skip,limit)




