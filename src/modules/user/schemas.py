from uuid import UUID

from pydantic import EmailStr, Field

from src.common.schemas.base_schema import BaseSchema


class UserCreate(BaseSchema):
    username: str
    password: str = Field(min_length=8, max_length=128)
    email: EmailStr

class UserRead(BaseSchema):
    id: UUID
    username: str
    email: EmailStr

class UserUpdate(BaseSchema):
    username: str|None = Field(default=None,max_length=64)
    email: EmailStr|None = None

