from typing import List

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.user.exceptions import EmailExistedException, UserExistedException, InvalidCredentialsException
from src.modules.user.models import User
from src.core.security import hash_password, verify_password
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
            raise EmailExistedException()

        if await self.repo.get_by_username(username) is not None:
            raise UserExistedException()

        user = User(
            username = username,
            password=hash_password(user.password),
            email = email,
        )

        self.repo.add(user)

        try:
            await self.session.commit()
        except IntegrityError as exc:
            await self.session.rollback()
            raise HTTPException(status_code=400, detail=str(exc))

        await self.session.refresh(user)
        return user

    async def get_by_username(self, username: str) -> User:
        user = await self.repo.get_by_username(username)
        if user is None:
            raise InvalidCredentialsException()
        return user

    async def authenticate_user(self, username: str, password: str) -> User:
        user = await self.get_by_username(username)
        if not verify_password(password, user.password):
            raise InvalidCredentialsException()
        return user

    async def get_all_users(self,skip:int = 0,limit:int = 100) -> List[User] | None:

        return await self.repo.get_all_users(skip,limit)




