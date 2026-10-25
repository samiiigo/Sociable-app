FROM python:3.12-slim-bookworm

WORKDIR /app

# Install the browser into a shared path. Without this, "playwright install" (run as root)
# puts Chromium under /root, and the non-root user below cannot find it.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY fetcher/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install --with-deps chromium \
    && chmod -R a+rX /ms-playwright

COPY fetcher/ fetcher/

# Non-root
RUN useradd -m fetcher && chown -R fetcher /app
USER fetcher

CMD ["python", "-m", "fetcher.worker"]