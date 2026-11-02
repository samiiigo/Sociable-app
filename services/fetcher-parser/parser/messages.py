from pydantic import BaseModel


class FetchResultMessage(BaseModel):
    """
    The fetcher's fetch.results message. Unknown fields are ignored, so the
    fetcher can add fields without breaking the parser.
    """

    job_id: str
    source_id: str | None = None
    url: str
    final_url: str | None = None
    status_code: int
    storage_key: str
    fetch_method: str | None = None
    fetch_time_ms: int | None = None
