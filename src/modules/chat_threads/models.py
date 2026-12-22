import uuid
from sqlalchemy import String, ForeignKey
from uuid import UUID

from sqlalchemy.orm import Mapped, mapped_column

from src.db.base import Base, CreateAtMixin, UpdateAtMixin


class ChatThreads(Base,CreateAtMixin,UpdateAtMixin):
    """客服会话"""

    __tablename__ = 'chat_threads'
    id : Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4
    )

    user_id : Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title : Mapped[str] = mapped_column(
        String(200),
        default="新会话",
        server_default="新会话"
    )