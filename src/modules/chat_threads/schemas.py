
from datetime import datetime
from uuid import UUID

from pydantic import Field
from src.common.schemas.base_schema import BaseSchema


class ChatThreadCreate(BaseSchema):
    title: str = Field(min_length=1,max_length=200,description="Title of the Chat thread",default="新会话")

class ChatRead(BaseSchema):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime

class ChatThreadUpdate(BaseSchema):
    title: str = Field(min_length=1,max_length=200,description="新标题")