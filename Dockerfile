# ── WonderTale Backend — Docker Image ────────────────────────────────────────
# Python 3.12 slim · FastAPI + Uvicorn · asyncpg · Google ADK
# Target: Google Cloud Run
#
# Build:  docker build -t wondertale-api .
# Run:    docker run -p 8080:8080 --env-file .env wondertale-api

# ── Stage 1: dependency installer ────────────────────────────────────────────
FROM python:3.12-slim AS builder

# System libs needed to compile asyncpg (PostgreSQL C driver) + cffi
RUN apt-get update && apt-get install -y --no-install-recommends \
        gcc \
        libpq-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build

# Install into an isolated prefix so we can copy cleanly to the runtime stage
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt


# ── Stage 2: runtime image ───────────────────────────────────────────────────
FROM python:3.12-slim AS runtime

# Only the runtime PostgreSQL client library — no compiler in final image
RUN apt-get update && apt-get install -y --no-install-recommends \
        libpq5 \
    && rm -rf /var/lib/apt/lists/*

# Non-root user for security (Cloud Run best practice)
RUN useradd --create-home --shell /bin/bash app
WORKDIR /app

# Copy installed Python packages from builder stage
COPY --from=builder /install /usr/local

# Copy entire project — .dockerignore excludes frontend/, .venv/, .env, etc.
COPY . .

RUN chmod +x ./entrypoint.sh \
    && chown -R app:app /app

USER app

# Cloud Run injects $PORT (default 8080) — do not hardcode
EXPOSE 8080

# One worker: sessions/media_queue.py and sessions/context.py use in-process
# async state (asyncio.Queue + ContextVar) — cannot be shared across OS processes.
ENTRYPOINT ["./entrypoint.sh"]
