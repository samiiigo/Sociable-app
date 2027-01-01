from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"
    fetch_queue: str = "fetch.requests"  #must match the fetcher's setting
    sources_path: str = "scheduler/sources.yaml"  #relative to services/fetcher-parser/
    tick_seconds: int = 30
    max_jitter_seconds: int = 30

    class Config:
        env_prefix = "SCHEDULER_"


settings = Settings()