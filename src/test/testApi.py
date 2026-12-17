from typing import Annotated

from fastapi import APIRouter, Depends
from src.core.security import oauth2_scheme

API_ROUTER = APIRouter(prefix="/api/test", tags=["tests"])


@API_ROUTER.get("/items/")
async def read_items(token: Annotated[str, Depends(oauth2_scheme)]):
    return {"token": token}