from uuid import UUID

from langchain_core.messages import HumanMessage, AIMessage
from langchain_core.runnables import configurable, Runnable, RunnableConfig
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.chat_threads.schemas import ChatHistoryResponse
from src.modules.chat_threads.schemas import ChatMessageResponse
from src.modules.chat_threads.exceptions import ChatThreadNotFound
from src.modules.chat_threads.models import ChatThreads
from src.modules.chat_threads.repositories import ChatThreadRepository


class ChatThreadService:

    def __init__(self,session:AsyncSession,checkpointer:BaseCheckpointSaver,agent:CompiledStateGraph):
        self.session = session
        self.repo = ChatThreadRepository(session)
        self.checkpointer = checkpointer
        self.agent = agent

    async def add(self,user_id:UUID,title:str):
        chat_thread = ChatThreads(user_id=user_id,title=title)
        self.repo.add(chat_thread)
        await self.session.commit()
        await self.session.refresh(chat_thread)
        return chat_thread

    # 查询当前用户所有会话
    async def list(self,user_id:UUID):
        chat_threads = await self.repo.list_by_user(user_id)
        return chat_threads

    # 重命名当前会话
    async def rename(self,chat_thread_id:UUID,user_id:UUID,title:str)-> ChatThreads:
        chat_thread = await self.repo.get_by_id(chat_thread_id,user_id)
        if chat_thread is None:
            raise ChatThreadNotFound()
        chat_thread.title = title
        await self.session.commit()
        await self.session.refresh(chat_thread)
        return chat_thread

    # 删除会话
    async def delete(self,chat_thread_id:UUID,user_id:UUID)-> ChatThreads:
        chat_thread = await self.repo.get_by_id(chat_thread_id,user_id)
        if chat_thread is None:
            raise ChatThreadNotFound()
        await self.session.delete(chat_thread)
        await self.checkpointer.aprune([str(chat_thread_id)],strategy="delete")
        await self.session.commit()
        return chat_thread

    async def get_history(self,chat_thread_id:UUID,user_id:UUID)-> ChatHistoryResponse:
        """获取会话历史"""

        # 判断会话是否为该用户的
        chat_thread = await self.repo.get_by_id(chat_thread_id,user_id)
        if chat_thread is None:
            raise ChatThreadNotFound()

        # 查询会话历史
        messages = []
        config : RunnableConfig = {
            "configurable":{
                "thread_id":chat_thread_id,
            }
        }
        state_snapshot = await self.agent.aget_state(config)

        # 封装历史消息

        for message in state_snapshot.values.get("messages",[]):
            if isinstance(message,HumanMessage):
                role = "user"
            elif isinstance(message,AIMessage):
                role = "assistant"
            else:
                continue
            if message.content:
                messages.append(ChatMessageResponse(role=role,content=message.text))

        return ChatHistoryResponse(thread_id=chat_thread_id,messages=messages)



