from typing import Annotated, List

from fastapi import APIRouter, Depends, status, Query

from src.common.schemas.response import APIResponse
from src.core.dependencies import SessionDps
from src.modules.user.schemas import UserCreate, UserRead
from src.modules.user.services import UserService

API_ROUTER = APIRouter(prefix="/api/user", tags=["users"])

def get_user_service(session:SessionDps) -> UserService:
    return UserService(session)

UserServiceDps = Annotated[UserService, Depends(get_user_service)]

@API_ROUTER.post("/register", response_model=APIResponse[UserRead])
async def register(user: UserCreate,service: UserServiceDps):

    user = await service.create_user(user)

    return {"data": user}

@API_ROUTER.get("/get_users",response_model=APIResponse[List[UserRead]])
async def get_all_users(
                        service: UserServiceDps,
                        skip:Annotated[int,Query(description="跳过的记录数")]=0,
                        limit:Annotated[int,Query(le=1000,description="返回的最大记录数")]=100,
):
    users = await service.get_all_users(skip,limit)
    return {"data": users}