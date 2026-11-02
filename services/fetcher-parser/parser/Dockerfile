FROM python:3.12-slim

WORKDIR /app

COPY parser/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY parser/ parser/

# Non-root
RUN useradd -m parserapp && chown -R parserapp /app
USER parserapp

CMD ["python", "-m", "parser.consumer"]
