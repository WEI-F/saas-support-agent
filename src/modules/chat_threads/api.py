from typing import Annotated

from fastapi import APIRouter, Depends
from uuid import UUID

from src.modules.chat_threads.schemas import ChatHistoryResponse
from src.common.schemas.response import APIResponse
from src.modules.chat_threads.schemas import ChatThreadUpdate
from src.core.dependencies import SessionDps, CurrentUserDps, CheckpointerDps, AgentDps
from src.modules.chat_threads.schemas import ChatRead, ChatThreadCreate
from src.modules.chat_threads.services import ChatThreadService

# service 依赖
def get_chat_thread_service(session:SessionDps,checkpointer:CheckpointerDps,agent:AgentDps) -> ChatThreadService:
    return ChatThreadService(session,checkpointer,agent)
ChatThreadServiceDps = Annotated[ChatThreadService,Depends(get_chat_thread_service)]

API_ROUTER = APIRouter(prefix="/api/chat-threads", tags=["chat-thread"])

@API_ROUTER.post("",response_model=APIResponse[ChatRead])
async def create_chat_thread(
        chat_thread:ChatThreadCreate,
        service:ChatThreadServiceDps,
        current_user:CurrentUserDps
):

    chat_thread = await service.add(current_user.id, chat_thread.title)
    return APIResponse(code=200,message="创建成功",data=chat_thread)

@API_ROUTER.get("",response_model=APIResponse[list[ChatRead]])
async def get_chat_threads(
        service:ChatThreadServiceDps,
        current_user:CurrentUserDps,
):
    chat_threads = await service.list(current_user.id)
    return APIResponse(code=200,message="查询成功",data=chat_threads)

@API_ROUTER.patch("/{chat_thread_id}",response_model=APIResponse[ChatRead])
async def update_chat_thread(
        chat_thread:ChatThreadUpdate,
        chat_thread_id:UUID,
        service:ChatThreadServiceDps,
        current_user:CurrentUserDps,
):
    chat_thread = await service.rename(chat_thread_id,current_user.id, chat_thread.title)
    return APIResponse(code=200,message="更新成功",data=chat_thread)

@API_ROUTER.delete("/{chat_thread_id}",response_model=APIResponse[ChatRead])
async def delete_chat_thread(
        chat_thread_id: UUID,
        service: ChatThreadServiceDps,
        current_user: CurrentUserDps,
):
    chat_thread = await service.delete(chat_thread_id,user_id=current_user.id)
    return APIResponse(code=200,message="删除成功",data=chat_thread)

@API_ROUTER.get("/{chat_thread_id}/messages",response_model=APIResponse[ChatHistoryResponse])
async def get_chat_thread_history(
        chat_thread_id: UUID,
        service: ChatThreadServiceDps,
        current_user:CurrentUserDps,
):
    messages = await service.get_history(chat_thread_id,current_user.id)
    return APIResponse(code=200,message="查询成功",data=messages)