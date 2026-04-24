from sqlalchemy import Column, Integer, Text, DateTime, String, func
from app.db.database import Base


class ScheduledPost(Base):
    __tablename__ = "scheduled_posts"

    id = Column(Integer, primary_key=True, index=True)
    content = Column(Text, nullable=False)
    platform = Column(String(50), nullable=False)
    scheduled_at = Column(DateTime, nullable=False)
    status = Column(String(20), default="scheduled")
    created_at = Column(DateTime, server_default=func.now())
    engagement_score = Column(Integer, nullable=True)
    score_reason = Column(Text, nullable=True)
    media_url = Column(String(255), nullable=True)
