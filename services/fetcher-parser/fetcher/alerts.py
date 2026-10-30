"""
Alert hook.

Every alert is always written to the log as an ERROR line named "alert", so
log-based alerting works with no setup. If FETCHER_ALERT_WEBHOOK_URL is set
(a Slack/Teams-style incoming webhook that accepts {"text": ...}) it is also
POSTed there, at most once per (kind, key) per FETCHER_ALERT_COOLDOWN_S so a
bad source cannot flood the channel.

An alert must never break a job, so webhook failures are logged and swallowed.
"""
from __future__ import annotations

import time

import httpx
import structlog

from fetcher.config import settings

log = structlog.get_logger()

_last_sent: dict[str, float] = {}


async def send_alert(kind: str, *, key: str = "", **fields) -> None:
    log.error("alert", alert_kind=kind, **fields)

    url = settings.alert_webhook_url
    if not url:
        return

    cooldown_key = f"{kind}:{key}"
    now = time.monotonic()
    last = _last_sent.get(cooldown_key)
    if last is not None and now - last < settings.alert_cooldown_s:
        return
    _last_sent[cooldown_key] = now

    details = ", ".join(f"{k}={v}" for k, v in fields.items())
    body = {"text": f"[scraper] {kind}: {details}", "kind": kind, **fields}
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(url, json=body)
    except Exception as e:  # never let alerting break a job
        log.warning("alert_webhook_failed", alert_kind=kind, error=str(e))