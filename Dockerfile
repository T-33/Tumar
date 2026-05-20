# Stage 1: Build Next.js frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci --silent
COPY frontend/ ./
RUN npm run build

# Stage 2: Python runtime
FROM python:3.12-slim
WORKDIR /app

RUN pip install --no-cache-dir poetry==2.2.1 && \
    poetry config virtualenvs.create false

COPY pyproject.toml poetry.lock ./
RUN poetry install --only main --no-root --no-interaction --no-ansi

# Runtime config injected by CI (generated from GitLab CI/CD variables)
COPY .env ./

# Copy frontend static export
COPY --from=frontend-builder /frontend/out ./static

# Copy backend source
COPY main.py config.py ./
COPY detection/ ./detection/
COPY clients/ ./clients/
COPY db/ ./db/
COPY routers/ ./routers/
COPY patterns/ ./patterns/
COPY utils/ ./utils/
COPY gandalf/ ./gandalf/

RUN mkdir -p /applogs

EXPOSE 80

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "80", "--workers", "1"]
