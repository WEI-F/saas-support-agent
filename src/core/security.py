from datetime import timedelta, datetime, UTC

import jwt
from fastapi import HTTPException
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash

from src.config.settings import settings

SECRET_KEY = settings.security.secret_key
ALGORITHM = settings.security.algorithm
ACCESS_TOKEN_EXPIRE_MINUTES = settings.security.access_token_expire_minutes

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/user/login")

# 推荐使用 Argon2
password_hash = PasswordHash.recommended()

# 哈希密码
def hash_password(plain: str) -> str:
    # pwdlib 内部自动处理了 encode 逻辑
    return password_hash.hash(plain)
# 确认密码
def verify_password(plain: str, hashed: str) -> bool:
    return password_hash.verify(plain, hashed)

# 创建token
def create_access_token(data : dict, expires_delta : timedelta | None = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(UTC) + expires_delta
    else:
        expire = datetime.now(UTC) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# 解码
def decode_access_token(token: str):
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401,detail="无效或已过期的凭证")