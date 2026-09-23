FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && playwright install --with-deps chromium

COPY fetcher/ fetcher/

# Non-root
RUN useradd -m fetcher && chown -R fetcher /app
USER fetcher

CMD ["python", "-m", "fetcher.worker"]