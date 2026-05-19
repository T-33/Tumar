from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # NocoDB (primary DB)
    nocodb_base_url: str = ""
    nocodb_api_token: str = ""
    nocodb_base_id: str = ""
    nocodb_events_table: str = "attack_events"

    # PostgreSQL (fallback, used only if nocodb_api_token is empty)
    database_url: str = "postgresql+asyncpg://tumar:tumar@localhost:5432/tumar"

    # Redis
    redis_url: str = "redis://localhost:6379"

    # Milvus
    milvus_uri: str = "http://localhost:19530"
    milvus_token: str = ""
    milvus_user: str = ""
    milvus_password: str = ""

    # AlemPlus
    alemplus_base_url: str = "https://api.alem.ai/v1"
    alemplus_api_key: str = ""
    alemplus_embedder_api_key: str = ""  # separate key for embedder; falls back to alemplus_api_key
    alemplus_embedder_model: str = "embedder"
    alemplus_llm_model: str = "alemllm"

    # Langfuse
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = "https://cloud.langfuse.com"

    # App
    tumar_demo_api_key: str = "tumar_demo_xxx"
    demo_project_id: str = "00000000-0000-0000-0000-000000000001"
    log_level: str = "INFO"


@lru_cache
def get_settings() -> Settings:
    return Settings()
