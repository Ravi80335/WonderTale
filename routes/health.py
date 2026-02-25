"""
WonderTale — Health Check Route
"""

from fastapi import APIRouter

from agent import AUDIO_MODE

router = APIRouter()


@router.get("/health")
async def health():
    """Health check for Cloud Run."""
    return {
        "status": "ok",
        "service": "wondertale",
        "version": "0.2.0",
        "mode": "audio" if AUDIO_MODE else "text",
    }
