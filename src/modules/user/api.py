from datetime import timedelta
from typing import Annotated, List

from fastapi import APIRouter, Depends, Query
from fastapi.security import OAuth2PasswordRequestForm

from src.core import security
from src.common.schemas.response import APIResponse
from src.core.dependencies import SessionDps, CurrentUserDps
from src.modules.user.schemas import UserCreate, UserRead, UserUpdate
from src.modules.user.services import UserService

API_ROUTER = APIRouter(prefix="/api/user", tags=["users"])

# service 依赖
def get_user_service(session:SessionDps) -> UserService:
    return UserService(session)
UserServiceDps = Annotated[UserService, Depends(get_user_service)]

@API_ROUTER.post("/register", response_model=APIResponse[UserRead])
async def register(user: UserCreate,service: UserServiceDps):

    user = await service.create_user(user)

    return {"data": user}

@API_ROUTER.post("/login")
async def login(service: UserServiceDps, form_data: OAuth2PasswordRequestForm = Depends()):
    # 用户登陆认证
    user = await service.authenticate_user(form_data.username, form_data.password)

    # 创建token
    access_token_expires = timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(data={"sub":str(user.id)}, expires_delta=access_token_expires)

    return {"access_token": access_token, "token_type": "bearer"}


@API_ROUTER.get("/get_users",response_model=APIResponse[List[UserRead]])
async def get_all_users(
                        service: UserServiceDps,
                        skip:Annotated[int,Query(description="跳过的记录数")]=0,
                        limit:Annotated[int,Query(le=1000,description="返回的最大记录数")]=100,
):
    users = await service.get_all_users(skip,limit)
    return {"data": users}

@API_ROUTER.patch("/me",response_model=APIResponse[UserRead],description="用户信息更新")
async def me(
        service: UserServiceDps,
        data:UserUpdate,
        current_user:CurrentUserDps
):
    user = await service.update_user_info(current_user.id,data)
    return APIResponse(code=200,message="更新成功",data=user)

@API_ROUTER.get("/me",response_model=APIResponse[UserRead])
async def get_me(
        service: UserServiceDps,
        current_user:CurrentUserDps,
):
    user = await service.get_user_info(current_user.id)
    return {"data": user}