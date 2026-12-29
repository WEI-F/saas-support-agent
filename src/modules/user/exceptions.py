from src.core.exceptions import BaseAppException


class EmailExistedException(BaseAppException):
    status_code: int = 409
    code: str = "Email_Already_Existed"
    message: str = "邮箱已存在"

class UserExistedException(BaseAppException):
    status_code: int = 409
    code: str = "User_Already_Existed"
    message = "用户名已存在"

class InvalidCredentialsException(BaseAppException):
    status_code: int = 401
    code: str = "Invalid_Credentials"
    message: str = "用户名或密码错误"

class UserNotFoundException(BaseAppException):
    status_code: int = 404
    code: str = "User_Not_Found"
    message = "用户不存在"

