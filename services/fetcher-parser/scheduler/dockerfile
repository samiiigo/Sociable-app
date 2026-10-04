FROM python:3.12-slim

WORKDIR /app

COPY scheduler/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY scheduler/ scheduler/

RUN useradd -m scheduler && chown -R scheduler /app
USER scheduler

CMD ["python", "-m", "scheduler.scheduler"]