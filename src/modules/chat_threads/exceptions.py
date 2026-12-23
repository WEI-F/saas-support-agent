from src.core.exceptions import BaseAppException

"""会话不存在异常处理"""
class ChatThreadNotFound(BaseAppException):
    status_code: int = 404
    code: str = "CHAT_THREAD_NOT_FOUND"
    message: str = "当前会话不存在"
