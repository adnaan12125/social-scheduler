from datetime import datetime, timedelta, timezone
from typing import List
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.post import ScheduledPost
from app.schemas.post import PostCreate, AnalyticsResponse, PlatformStats


def create_post(db: Session, data: PostCreate) -> ScheduledPost:
    post = ScheduledPost(
        content=data.content,
        platform=data.platform.value,
        scheduled_at=data.scheduled_at,
        engagement_score=data.engagement_score,
        score_reason=data.score_reason,
        media_url=data.media_url,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


def get_all_posts(db: Session) -> List[ScheduledPost]:
    return db.query(ScheduledPost).order_by(ScheduledPost.scheduled_at).all()


def get_upcoming_posts(db: Session) -> List[ScheduledPost]:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    cutoff = now + timedelta(days=7)  # Changed from 24 hours to 7 days
    return (
        db.query(ScheduledPost)
        .filter(
            ScheduledPost.scheduled_at >= now,
            ScheduledPost.scheduled_at <= cutoff,
            ScheduledPost.status == "scheduled",
        )
        .order_by(ScheduledPost.scheduled_at)
        .all()
    )


def update_post_status(db: Session, post_id: int, status: str) -> ScheduledPost | None:
    post = db.query(ScheduledPost).filter(ScheduledPost.id == post_id).first()
    if not post:
        return None
    post.status = status
    db.commit()
    db.refresh(post)
    return post


def get_analytics(db: Session) -> AnalyticsResponse:
    total = db.query(func.count(ScheduledPost.id)).scalar() or 0
    avg_score = db.query(func.avg(ScheduledPost.engagement_score)).scalar()

    rows = (
        db.query(
            ScheduledPost.platform,
            func.count(ScheduledPost.id).label("count"),
            func.avg(ScheduledPost.engagement_score).label("avg_score"),
        )
        .group_by(ScheduledPost.platform)
        .all()
    )

    by_platform = [
        PlatformStats(
            platform=row.platform,
            count=row.count,
            avg_score=round(float(row.avg_score), 2) if row.avg_score else None,
        )
        for row in rows
    ]

    return AnalyticsResponse(
        total_posts=total,
        average_engagement_score=round(float(avg_score), 2) if avg_score else None,
        posts_by_platform=by_platform,
    )
