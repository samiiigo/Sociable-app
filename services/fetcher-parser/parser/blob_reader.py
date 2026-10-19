from azure.storage.blob.aio import BlobServiceClient

from parser.config import settings

_client: BlobServiceClient | None = None


def _get_client() -> BlobServiceClient:
    global _client
    if _client is None:
        if not settings.azure_storage_connection_string:
            raise RuntimeError("PARSER_AZURE_STORAGE_CONNECTION_STRING is not set")
        _client = BlobServiceClient.from_connection_string(
            settings.azure_storage_connection_string
        )
    return _client


async def read_html(storage_key: str) -> str:
    """Download the raw HTML the fetcher stored under storage_key."""
    container = _get_client().get_container_client(settings.azure_container_name)
    stream = await container.get_blob_client(storage_key).download_blob()
    data = await stream.readall()
    return data.decode("utf-8", errors="replace")


async def close_blob_client():
    global _client
    if _client is not None:
        await _client.close()
        _client = None
