from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    """database"""
    db_host: str|None = None
    db_port: int=5432
    db_user: str|None = None
    db_password: str|None = None
    db_name: str|None = None

    model_config = SettingsConfigDict(env_file=".env",extra="allow")


    # database url
    @computed_field
    @property
    def database_url(self)->str:
        return (
            f"postgresql+asyncpg://{str(self.db_user)}:{str(self.db_password)}"
            f"@{str(self.db_host)}:{self.db_port}/{str(self.db_name)}"
        )

settings = Settings()