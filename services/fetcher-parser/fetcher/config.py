from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    #Queue
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"
    fetch_queue: str = "fetch.requests"
    result_queue: str = "fetch.results"
    dead_letter_queue: str = "fetch.dead_letter"
    prefetch_count: int = 4  #concurrent jobs per pod
    discovery_queue: str = "fetch.discoveries"

    #Object storage (Azure Blob Storage)
    azure_storage_connection_string: str | None = None
    azure_container_name: str = "fetched-pages"

    #Fetch behavior
    default_timeout_s: float = 20.0
    render_timeout_s: float = 30.0
    max_retries: int = 3
    user_agent: str = "EventScraperFetcher/1.0 (+https://sociableapp.live/bot)" #declares us as friendly bot
    respect_robots_txt: bool = True
    browser_pool_size: int = 3  #persistent headless browser contexts per pod

    class Config:
        env_prefix = "FETCHER_"


settings = Settings()
