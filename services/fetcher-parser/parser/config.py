from pydantic_settings import BaseSettings
from pydantic import Field, SecretStr


class Settings(BaseSettings):
    # Backend event API
    backend_url: str = "http://localhost:8080"
    backend_timeout_seconds: float = 15.0
    # Shared ingest key; must equal the backend's app.ingest-api-key (INGEST_API_KEY).
    backend_api_key: SecretStr | None = None

    # Optional geocode.maps.co fallback; local venue lookup needs no API key.
    geocoding_api_key: SecretStr | None = None
    geocoding_timeout_seconds: float = Field(default=5.0, gt=0, le=10)
    geocoding_batch_budget_seconds: float = Field(default=60.0, gt=0, le=120)
    geocoding_min_interval_seconds: float = Field(default=1.0, ge=1)
    geocoding_cache_database_url: SecretStr | None = None

    # Queue
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"
    result_queue: str = "fetch.results"  # must match the fetcher's result_queue
    dead_letter_queue: str = "parse.dead_letter"
    prefetch_count: int = 8  # concurrent pages per pod

    # Object storage: where the fetcher put the raw HTML (Azure Blob Storage)
    azure_storage_connection_string: str | None = None
    azure_container_name: str = "fetched-pages"  # must match the fetcher's container

    class Config:
        env_prefix = "PARSER_"


settings = Settings()
