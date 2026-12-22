

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.chat_threads.models import ChatThreads


class ChatThreadRepository(BaseModel):
    def __init__(self, session: AsyncSession):
        self.session = session

    def add(self,chatThread: ChatThreads):
        self.session.add(chatThread)

