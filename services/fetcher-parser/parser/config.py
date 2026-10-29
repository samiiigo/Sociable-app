from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Backend event API
    backend_url: str = "http://localhost:8080"
    backend_timeout_seconds: float = 15.0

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
