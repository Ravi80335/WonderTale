#!/bin/sh
# WonderTale backend entrypoint
# 1. Run Alembic migrations (idempotent — safe on every cold start)
# 2. Start Uvicorn bound to $PORT (Cloud Run injects this, default 8080)
set -e

echo "[entrypoint] Running database migrations..."
alembic upgrade head

echo "[entrypoint] Starting WonderTale API on port ${PORT:-8080}..."
exec uvicorn main:app \
    --host 0.0.0.0 \
    --port "${PORT:-8080}" \
    --workers 1 \
    --log-level "${LOG_LEVEL:-info}"
