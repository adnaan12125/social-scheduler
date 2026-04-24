from fastapi import APIRouter, Depends, HTTPException, File, UploadFile
from sqlalchemy.orm import Session
import os
import shutil
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

from app.db.database import get_db
from app.schemas.post import (
    SmartPostRequest,
    SmartPostResponse,
    PostCreate,
    PostOut,
    StatusUpdate,
    AnalyticsResponse,
)
from app.services import post_service, llm_service

router = APIRouter(prefix="/posts", tags=["Posts"])

# Media upload directory
MEDIA_DIR = Path("app/frontend/media")
MEDIA_DIR.mkdir(exist_ok=True)

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".mp4", ".webm", ".mov"}


# ── 0. Media upload ───────────────────────────────────────────────────────────

@router.post("/upload-media")
async def upload_media(file: UploadFile = File(...)):
    """Upload an image or video file for posts."""
    try:
        # Validate file extension
        file_ext = Path(file.filename).suffix.lower()
        if file_ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
            )

        # Validate file size (max 50MB)
        file_size = 0
        file_path = MEDIA_DIR / file.filename
        with open(file_path, "wb") as buffer:
            while chunk := await file.read(8192):
                file_size += len(chunk)
                buffer.write(chunk)
                if file_size > 50 * 1024 * 1024:  # 50MB limit
                    file_path.unlink()
                    raise HTTPException(status_code=413, detail="File too large (max 50MB)")

        return {"media_url": f"/static/media/{file.filename}"}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(exc)}")


# ── 1. Smart generation ───────────────────────────────────────────────────────

@router.post("/smart", response_model=SmartPostResponse)
def smart_generate(req: SmartPostRequest):
    """Use Gemini to enhance the post and return full enrichment."""
    try:
        data = llm_service.generate_smart_post(req.content, req.platform.value)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM error: {exc}")

    return SmartPostResponse(
        original=req.content,
        improved_content=data["improved_content"],
        hashtags=data["hashtags"],
        engagement_score=data["engagement_score"],
        score_reason=data["score_reason"],
        best_time=data["best_time"],
    )


# ── 2. Schedule a post ────────────────────────────────────────────────────────

@router.post("", response_model=PostOut, status_code=201)
def schedule_post(payload: PostCreate, db: Session = Depends(get_db)):
    """Save a post to the database."""
    try:
        return post_service.create_post(db, payload)
    except Exception as exc:
        logger.error(f"Error scheduling post: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to schedule post: {str(exc)}")


# ── 3. Upcoming posts (next 24 h) ─────────────────────────────────────────────

@router.get("/upcoming", response_model=list[PostOut])
def upcoming_posts(db: Session = Depends(get_db)):
    return post_service.get_upcoming_posts(db)


# ── 4. All posts ──────────────────────────────────────────────────────────────

@router.get("", response_model=list[PostOut])
def all_posts(db: Session = Depends(get_db)):
    return post_service.get_all_posts(db)


# ── 5. Analytics ──────────────────────────────────────────────────────────────

@router.get("/analytics", response_model=AnalyticsResponse)
def analytics(db: Session = Depends(get_db)):
    return post_service.get_analytics(db)


# ── 6. Status update (bonus) ──────────────────────────────────────────────────

@router.patch("/{post_id}/status", response_model=PostOut)
def update_status(post_id: int, body: StatusUpdate, db: Session = Depends(get_db)):
    post = post_service.update_post_status(db, post_id, body.status)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post


# ── 7. Multi-platform conversion (bonus) ─────────────────────────────────────

@router.post("/convert")
def convert(req: SmartPostRequest):
    """Convert content into LinkedIn, Twitter, and Instagram versions."""
    try:
        return llm_service.convert_for_platforms(req.content)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM error: {exc}")
