"""
WonderTale — Application Entry Point
"""

from dotenv import load_dotenv

load_dotenv()  # Must run before any project imports (agent.py reads env vars at module level)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.health import router as health_router
from routes.websocket import router as ws_router

app = FastAPI(title="WonderTale Server", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(ws_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
