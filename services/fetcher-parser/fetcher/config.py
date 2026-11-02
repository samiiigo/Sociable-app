from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    #Queue
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"
    fetch_queue: str = "fetch.requests"
    result_queue: str = "fetch.results"
    discovery_queue: str = "fetch.discoveries"
    dead_letter_queue: str = "fetch.dead_letter"
    prefetch_count: int = 4  #concurrent jobs per pod

    #Object storage (Azure Blob Storage)
    azure_storage_connection_string: str | None = None
    azure_container_name: str = "fetched-pages"

    #Fetch behavior
    default_timeout_s: float = 20.0
    render_timeout_s: float = 30.0
    max_retries: int = 3  #total attempts per job (the first try plus retries)
    user_agent: str = "EventScraperFetcher/1.0 (+https://sociableapp.live/bot)" #declares us as friendly bot
    respect_robots_txt: bool = True
    browser_pool_size: int = 3  #persistent headless browser contexts per pod

    #Retry / backoff
    backoff_base_s: float = 1.0  #first retry waits about this long, then doubles
    backoff_max_s: float = 30.0  #cap on the exponential backoff
    retry_after_max_s: float = 60.0  #longest Retry-After we are willing to honour
    pool_acquire_timeout_s: float = 60.0  #how long a job waits for a free browser

    #Politeness / anti-blocking
    min_domain_delay_s: float = 1.0  #minimum gap between requests to the same site
    block_strike_threshold: int = 3  #consecutive 403/429s before we pause a domain
    block_cooldown_s: float = 60.0  #how long a domain stays paused

    #Monitoring
    metrics_port: int = 9100  #Prometheus /metrics endpoint; 0 disables it
    alert_webhook_url: str | None = None  #Slack/Teams-style incoming webhook; unset = log-only alerts
    alert_cooldown_s: float = 300.0  #max one webhook per alert kind+key in this window

    class Config:
        env_prefix = "FETCHER_"


settings = Settings()