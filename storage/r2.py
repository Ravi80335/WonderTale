"""
WonderTale — Cloudflare R2 Storage Client

Uses the AWS S3-compatible API exposed by Cloudflare R2 via boto3.
Gracefully disables itself if R2_* env vars are not set.

Public URL format: https://{R2_PUBLIC_DOMAIN}/{key}
(Requires a custom domain configured in the Cloudflare R2 dashboard.)
"""

import logging
import os

logger = logging.getLogger(__name__)

R2_ACCOUNT_ID = os.getenv("R2_ACCOUNT_ID", "")
R2_ACCESS_KEY_ID = os.getenv("R2_ACCESS_KEY_ID", "")
R2_SECRET_ACCESS_KEY = os.getenv("R2_SECRET_ACCESS_KEY", "")
R2_BUCKET_NAME = os.getenv("R2_BUCKET_NAME", "wondertale-assets")
R2_PUBLIC_DOMAIN = os.getenv("R2_PUBLIC_DOMAIN", "")
R2_ENDPOINT_URL = os.getenv("R2_ENDPOINT_URL", "")

_client = None


def _get_client():
    """Lazily create and cache the boto3 S3 client for R2."""
    global _client
    if _client is not None:
        return _client

    if not all([R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY]):
        logger.warning("R2 credentials not set — R2 storage disabled")
        return None

    try:
        import boto3
        _client = boto3.client(
            "s3",
            endpoint_url=R2_ENDPOINT_URL,
            aws_access_key_id=R2_ACCESS_KEY_ID,
            aws_secret_access_key=R2_SECRET_ACCESS_KEY,
            region_name="auto",
        )
        logger.info("R2 client initialised [bucket=%s]", R2_BUCKET_NAME)
    except ImportError:
        logger.error("boto3 not installed — R2 storage unavailable")
        return None
    except Exception as e:
        logger.error("R2 client init failed: %s", e)
        return None

    return _client


def is_available() -> bool:
    return _get_client() is not None


def illustration_key(user_id: str, story_id: str, segment_index: int) -> str:
    """Canonical R2 key for a story illustration."""
    return f"illustrations/{user_id}/{story_id}/segment_{segment_index}.png"


def get_public_url(key: str) -> str | None:
    """Return a presigned HTTPS URL for an R2 object."""
    client = _get_client()
    if client is None:
        # Fallback to public domain if configured but boto3 failed
        if R2_PUBLIC_DOMAIN:
            domain = R2_PUBLIC_DOMAIN.rstrip("/")
            # Append bucket name since it might be required for MinIO/S3 paths
            if domain.startswith("http://") or domain.startswith("https://"):
                return f"{domain}/{R2_BUCKET_NAME}/{key}"
            return f"https://{domain}/{R2_BUCKET_NAME}/{key}"
        return None
        
    try:
        url = client.generate_presigned_url(
            ClientMethod='get_object',
            Params={'Bucket': R2_BUCKET_NAME, 'Key': key},
            ExpiresIn=604800 # 7 days
        )
        return url
    except Exception as e:
        logger.error("Failed to generate presigned URL [key=%s]: %s", key, e)
        return None


def upload_image(key: str, data: bytes, mime_type: str = "image/png") -> bool:
    """
    Upload raw image bytes to R2.

    Args:
        key:       R2 object key (use illustration_key() helper).
        data:      Raw image bytes.
        mime_type: MIME type string (default: image/png).

    Returns:
        True on success, False if R2 is unavailable or upload fails.
    """
    client = _get_client()
    if client is None:
        return False
    try:
        client.put_object(
            Bucket=R2_BUCKET_NAME,
            Key=key,
            Body=data,
            ContentType=mime_type,
            # Illustrations are content-addressed (key includes user/story/segment).
            # Mark immutable so browsers and CDN edge nodes cache indefinitely.
            CacheControl="public, max-age=31536000, immutable",
        )
        logger.debug("R2 upload OK [key=%s size=%d]", key, len(data))
        return True
    except Exception as e:
        logger.error("R2 upload failed [key=%s]: %s", key, e)
        return False


def delete_image(key: str) -> bool:
    """Delete an object from R2. Returns True on success."""
    client = _get_client()
    if client is None:
        return False
    try:
        client.delete_object(Bucket=R2_BUCKET_NAME, Key=key)
        logger.debug("R2 delete OK [key=%s]", key)
        return True
    except Exception as e:
        logger.error("R2 delete failed [key=%s]: %s", key, e)
        return False
