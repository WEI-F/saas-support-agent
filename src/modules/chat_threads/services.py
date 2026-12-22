import uuid
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from modules import chat_threads
from modules.chat_threads.models import ChatThreads
from modules.chat_threads.repositories import ChatThreadRepository
from modules.user.models import User


class ChatThreadService:

    def __init__(self,session:AsyncSession):
        self.session = session
        self.repo = ChatThreadRepository(session)

    async def add(self,user_id:UUID,title:str):
        chat_thread = ChatThreads(user_id=user_id,title=title)
        self.repo.add(chat_thread)
        await self.session.commit()
        await self.session.refresh(chat_thread)
        return chat_thread
