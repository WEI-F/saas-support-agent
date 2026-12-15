from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

# 推荐使用 Argon2
password_hash = PasswordHash.recommended()

def hash_password(plain: str) -> str:
    # pwdlib 内部自动处理了 encode 逻辑
    return password_hash.hash(plain)

def verify_password(plain: str, hashed: str) -> bool:
    return password_hash.verify(plain, hashed)

