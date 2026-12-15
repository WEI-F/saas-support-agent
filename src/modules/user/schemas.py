from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    username: str
    password: str = Field(min_length=8, max_length=128)
    email: EmailStr

class UserRead(BaseModel):
    id: UUID
    username: str
    email: EmailStr

