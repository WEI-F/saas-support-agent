from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

from src.common.schemas.base_schema import BaseSchema


class UserCreate(BaseSchema):
    username: str
    password: str = Field(min_length=8, max_length=128)
    email: EmailStr

class UserRead(BaseSchema):
    id: UUID
    username: str
    email: EmailStr

