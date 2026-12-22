
from datetime import datetime
from uuid import UUID

from pydantic import Field
from pygments.lexers import data

from common.schemas.base_schema import BaseSchema


class ChatThreadCreate(BaseSchema):
    title: str = Field(description="Title of the Chat thread",default="新会话")

class ChatRead(BaseSchema):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime