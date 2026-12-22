from typing import Annotated

from fastapi import APIRouter, Depends

from core.dependencies import SessionDps, CurrentUserDps
from modules.chat_threads.schemas import ChatRead, ChatThreadCreate
from modules.chat_threads.services import ChatThreadService


def get_chat_thread_service(session:SessionDps) -> ChatThreadService:
    return ChatThreadService(session)

ChatThreadServiceDps = Annotated[ChatThreadService,Depends(get_chat_thread_service)]

API_ROUTER = APIRouter(prefix="/api/chat-threads", tags=["Chat"])

@API_ROUTER.post("",response_model=ChatRead)
async def create_chat_thread(
        chat_thread:ChatThreadCreate,
        service:ChatThreadServiceDps,
        current_user:CurrentUserDps
) -> ChatRead:

    chat_thread = await service.add(current_user.id, chat_thread.title)
    return chat_thread