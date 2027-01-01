import hashlib
import time

from azure.storage.blob import ContentSettings
from azure.storage.blob.aio import BlobServiceClient

from fetcher.config import settings

_client: BlobServiceClient | None = None


def _get_client() -> BlobServiceClient:
    global _client
    if _client is None:
        if not settings.azure_storage_connection_string:
            raise RuntimeError(
                "FETCHER_AZURE_STORAGE_CONNECTION_STRING is not set"
            )
        _client = BlobServiceClient.from_connection_string(
            settings.azure_storage_connection_string
        )
    return _client


async def store_html(url: str, html: str) -> str:
    """Upload raw HTML, return the blob name (not the bytes) to pass downstream."""
    digest = hashlib.sha256(url.encode()).hexdigest()[:16]
    blob_name = f"{time.strftime('%Y/%m/%d')}/{digest}-{int(time.time())}.html"

    container_client = _get_client().get_container_client(settings.azure_container_name)
    if not await container_client.exists():
        await container_client.create_container()
    blob_client = container_client.get_blob_client(blob_name)

    await blob_client.upload_blob(
        html.encode("utf-8"),
        overwrite=True,
        content_settings=ContentSettings(content_type="text/html; charset=utf-8"),
    )
    return blob_name


async def close_storage_client():
    global _client
    if _client is not None:
        await _client.close()
        _client = None
