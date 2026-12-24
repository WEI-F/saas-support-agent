from pathlib import Path

from pydantic import computed_field, Field, PostgresDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

APP_ROOT = Path(__file__).resolve().parents[2]

class EnvSettings(BaseSettings):
    """公共settings"""
    model_config =SettingsConfigDict(
        env_file=(APP_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        env_ignore_empty=True
    )

# APP 相关配置
class AppSettings(EnvSettings):
    name: str = Field(alias="APP_NAME")
    host: str = Field(alias="APP_HOST")
    port: int = Field(alias="APP_PORT")
    debug: bool = Field(alias="APP_DEBUG", default=True, description="是否开启debug")

# 数据库相关配置
class DatabaseSettings(EnvSettings):
    host: str = Field(alias="DB_HOST")
    port: int = Field(alias="DB_PORT")
    name: str = Field(alias="DB_NAME")
    user: str = Field(alias="DB_USER")
    password: str = Field(alias="DB_PASSWORD")
    pool_size: int = Field(alias="DB_POOL_SIZE")
    max_overflow: int = Field(alias="DB_MAX_OVERFLOW")
    echo: bool = Field(alias="DB_ECHO")

    # database url
    @computed_field
    @property
    def url(self) -> str:
        return PostgresDsn.build(
            scheme="postgresql+asyncpg",
            host=self.host,
            port=self.port,
            username=self.user,
            password=self.password,
            path=self.name
        ).encoded_string()

    # checkpoint
    @computed_field
    @property
    def checkpoint_url(self) -> str:
        return PostgresDsn.build(
            scheme="postgresql",
            host=self.host,
            port=self.port,
            username=self.user,
            password=self.password,
            path=self.name
        ).encoded_string()

# 日志相关配置
class LoggingSettings(EnvSettings):
    level: str = Field(alias="LOGGING_LEVEL")

# 安全相关配置
class SecuritySettings(EnvSettings):
    secret_key: str = Field(alias="SECRET_KEY")
    algorithm: str = Field(alias="ALGORITHM")
    access_token_expire_minutes: int = Field(alias="ACCESS_TOKEN_EXPIRE_MINUTES")

# 大模型相关配置
class LLMSettings(EnvSettings):
    """大模型相关配置（OpenAI 兼容协议）"""
    api_key: str = Field(alias="LLM_API_KEY")
    base_url: str = Field(alias="LLM_BASE_URL")
    model: str = Field(alias="LLM_MODEL")
    temperature: float = Field(alias="LLM_TEMPERATURE", default=0.7, ge=0.0, le=2.0)
    max_tokens: int | None = Field(alias="LLM_MAX_TOKENS", default=None)
    timeout: float = Field(alias="LLM_TIMEOUT", default=60.0, gt=0)
    max_retries: int = Field(alias="LLM_MAX_RETRIES", default=2, ge=0)
    streaming: bool = Field(alias="LLM_STREAM",default=True)


class Settings(EnvSettings):
    app: AppSettings = Field(default_factory=AppSettings)
    db: DatabaseSettings = Field(default_factory=DatabaseSettings)
    logging: LoggingSettings = Field(default_factory=LoggingSettings)
    security: SecuritySettings = Field(default_factory=SecuritySettings)
    llm: LLMSettings = Field(default_factory=LLMSettings)


settings = Settings()