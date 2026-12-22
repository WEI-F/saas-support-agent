
from typing import Generic,TypeVar

from src.common.schemas.base_schema import BaseSchema

T = TypeVar("T")

class APIResponse(BaseSchema,Generic[T]):
    """统一API响应结构"""
    code: int = 200
    message: str = "操作成功"
    data: T | None = None

    model_config = {
        "json_schema_extra":{
            "example":{
                "code":200,
                "message":"操作成功",
                "data":{"username":"wyf"}
            }
        }
    }