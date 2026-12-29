from uuid import UUID

from fastapi.sse import ServerSentEvent
from langchain_core.messages import HumanMessage
from langchain_core.runnables import RunnableConfig
from langgraph.graph.state import CompiledStateGraph
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.chat_threads.exceptions import ChatThreadNotFound
from src.modules.chat_threads.repositories import ChatThreadRepository
from src.modules.chat.schemas import ChatRequest

class ChatService:
    def __init__(self,agent:CompiledStateGraph,session:AsyncSession):
        self.agent = agent
        self.repo = ChatThreadRepository(session)


    async def chat_stream(self,request: ChatRequest,user_id:UUID):
        """实现流式对话的功能"""

        # 判断会话是否存在
        chat_thread = await self.repo.get_by_id(request.thread_id,user_id)
        if chat_thread is None:
            raise ChatThreadNotFound()

        # 组织输入
        _input = {"messages":[HumanMessage(request.message)]}

        # 配置，实现会话记忆
        config : RunnableConfig = {
            "configurable":{
                "thread_id":str(request.thread_id),
            }
        }

        stream = await self.agent.astream_events(
            input=_input,
            config=config,
            version="v3"
        )

        async for message in stream.messages:
            async for chunk in message.text:
                yield ServerSentEvent(data=chunk,event="message",retry=3)

        yield ServerSentEvent(data="END",event="done",retry=3)