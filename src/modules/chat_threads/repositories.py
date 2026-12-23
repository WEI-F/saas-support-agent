from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.chat_threads.models import ChatThreads


class ChatThreadRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    def add(self,chatThread: ChatThreads):
        self.session.add(chatThread)

    async def list_by_user(self, user_id:UUID)-> list[ChatThreads]:
        stmt = (
            select(ChatThreads)
            .where(ChatThreads.user_id == user_id)
            .order_by(ChatThreads.updated_at.desc())
        )
        results = await self.session.scalars(stmt)
        return list(results.all())

    async def get_by_id(self,chatThread_id:UUID,user_id:UUID)-> ChatThreads | None:
        stmt = (
            select(ChatThreads)
            .where(
                ChatThreads.id == chatThread_id,
                ChatThreads.user_id == user_id
            )
        )
        result = await self.session.scalar(stmt)
        return result






