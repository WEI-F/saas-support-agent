from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.sse import EventSourceResponse

from src.core.dependencies import CurrentUserDps, SessionDps, AgentDps
from src.modules.chat.schemas import ChatRequest
from src.modules.chat.services import ChatService

API_ROUTER = APIRouter(prefix="/api/v1/chat", tags=["chat"])

# service 依赖
def get_chat_service(agent:AgentDps,session: SessionDps):
    return ChatService(agent,session)
ChatServiceDps = Annotated[ChatService,Depends(get_chat_service)]

@API_ROUTER.post("")
async def chat(
        request: ChatRequest,
        chatService: ChatServiceDps,
        current_user: CurrentUserDps
):
    async for response in chatService.chat_stream(request,current_user.id):
        yield response

