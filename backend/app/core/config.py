from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+asyncpg://localhost/resident103"
    guest_secret: SecretStr = SecretStr("")
    secure_cookie: bool = False
    requests_per_minute: int = Field(default=90, ge=1)
    openai_api_key: SecretStr = SecretStr("")
    openai_model: str = ""
    openai_reasoning_effort: str = ""
    openai_timeout: float = Field(default=6, gt=0, le=30)
    input_usd_per_million: float | None = None
    output_usd_per_million: float | None = None


settings = Settings()
