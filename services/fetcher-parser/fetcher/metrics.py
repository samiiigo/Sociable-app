"""
Prometheus metrics for the fetcher.

If prometheus_client is not installed (e.g. a dev machine that has not re-run
`pip install -r requirements.txt` yet) every metric becomes a no-op, so the
worker and the tests still run.

Scrape http://<pod>:<FETCHER_METRICS_PORT>/metrics (default 9100).
Queue depth is not measured here: use RabbitMQ's own prometheus plugin
(rabbitmq_prometheus, port 15692) for fetch.requests / fetch.dead_letter depth.
"""
from __future__ import annotations

import structlog

from fetcher.config import settings

log = structlog.get_logger()

try:
    from prometheus_client import Counter, Gauge, Histogram, start_http_server
except ImportError:

    class _Noop:
        def labels(self, *args, **kwargs):
            return self

        def inc(self, *args, **kwargs):
            pass

        def set(self, *args, **kwargs):
            pass

        def observe(self, *args, **kwargs):
            pass

    def Counter(*args, **kwargs):  # noqa: N802
        return _Noop()

    Gauge = Histogram = Counter

    def start_http_server(*args, **kwargs):
        log.warning("prometheus_client_missing", hint="pip install -r requirements.txt")


JOBS = Counter(
    "fetcher_jobs_total",
    "Jobs finished, by mode, source and outcome",
    ["mode", "source", "outcome"],  # outcome: succeeded | dead_lettered | robots_blocked
)
RETRIES = Counter(
    "fetcher_retries_total",
    "Retry attempts, by reason",
    ["reason"],
)
DEAD_LETTERS = Counter(
    "fetcher_dead_letters_total",
    "Jobs published to the dead-letter queue",
    ["reason", "source"],
)
CIRCUIT_OPEN = Counter(
    "fetcher_domain_circuit_open_total",
    "Times a domain was paused after repeated 403/429 responses",
    ["domain"],
)
FETCH_SECONDS = Histogram(
    "fetcher_fetch_seconds",
    "Duration of successful fetches",
    ["method"],  # static | rendered
)
POOL_AVAILABLE = Gauge(
    "fetcher_browser_pool_available",
    "Free browser contexts in the pool",
)


def start_metrics_server() -> None:
    if not settings.metrics_port:
        return
    try:
        start_http_server(settings.metrics_port)
    except OSError as e:
        log.warning("metrics_server_failed", port=settings.metrics_port, error=str(e))
        return
    log.info("metrics_server_started", port=settings.metrics_port)