"""
WonderTale — Application Entry Point
"""

from contextlib import asynccontextmanager
import logging
import os

from dotenv import load_dotenv

load_dotenv()  # Must run before any project imports (agent.py reads env vars at module level)

# ── Logging ──────────────────────────────────────────────────────────────────
# Set LOG_LEVEL=DEBUG env var for verbose output (default: INFO).
_LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
logging.basicConfig(
    level=getattr(logging, _LOG_LEVEL, logging.INFO),
    format="%(asctime)s [%(levelname)-8s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
# Silence noisy third-party libraries
for _noisy in ("httpx", "httpcore", "google", "urllib3"):
    logging.getLogger(_noisy).setLevel(logging.WARNING)

logger = logging.getLogger(__name__)
logger.info("WonderTale server starting [log_level=%s]", _LOG_LEVEL)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.health import router as health_router
from routes.websocket import router as ws_router
from routes.profiles import router as profiles_router
from routes.stories import router as stories_router
from routes.subscriptions import router as subscriptions_router
from routes.suggestions import router as suggestions_router
from routes.quiz import router as quiz_router
import db
from suggestions import load_cache, start_scheduler, stop_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Initializing database...")
    await db.init()
    load_cache()       # Restore persisted suggestions before first request
    # start_scheduler()  # Launch 3-timezone cron jobs + 10s warmup, disabled temporarily
    yield
    # Shutdown
    # stop_scheduler()
    logger.info("Disposing database...")
    await db.close()

app = FastAPI(title="WonderTale Server", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(ws_router)
app.include_router(profiles_router)
app.include_router(stories_router)
app.include_router(subscriptions_router)
app.include_router(suggestions_router)
app.include_router(quiz_router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
