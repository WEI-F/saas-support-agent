"""用户数据模型"""
import uuid
from datetime import datetime
from uuid import UUID

from sqlalchemy import String,func
from sqlalchemy.orm import mapped_column,Mapped

from src.db.base import CreateAtMixin, UpdateAtMixin
from src.db.base import Base


class User(Base,CreateAtMixin,UpdateAtMixin):
    __tablename__ = 'users'
    id : Mapped[UUID] = mapped_column(primary_key=True,default=uuid.uuid4)
    username : Mapped[str] = mapped_column(String(64),unique=True)
    password : Mapped[str] = mapped_column(String(255))
    email : Mapped[str] = mapped_column(String(320),unique=True)