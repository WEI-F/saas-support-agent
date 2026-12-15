"""用户数据模型"""
import uuid
from datetime import datetime
from uuid import UUID

from sqlalchemy import String,func
from sqlalchemy.orm import mapped_column,Mapped

from src.db.base import Base


class User(Base):
    __tablename__ = 'users'
    id : Mapped[UUID] = mapped_column(primary_key=True,default=uuid.uuid4)
    username : Mapped[str] = mapped_column(String(64),unique=True)
    password : Mapped[str] = mapped_column(String(255))
    email : Mapped[str] = mapped_column(String(320),unique=True)
    created_at : Mapped[datetime] = mapped_column(server_default=func.now(),comment="创建时间")
    updated_at : Mapped[datetime] = mapped_column(server_default=func.now(),onupdate=func.now,comment="更新时间")