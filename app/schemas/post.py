from pydantic import BaseModel, field_validator
from datetime import datetime
from typing import Optional, List
from enum import Enum


class PlatformEnum(str, Enum):
    linkedin = "LinkedIn"
    twitter = "Twitter"
    instagram = "Instagram"


# ── Smart generation ─────────────────────────────────────────────────────────

class SmartPostRequest(BaseModel):
    content: str
    platform: PlatformEnum

    @field_validator("content")
    @classmethod
    def content_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Content cannot be empty")
        return v.strip()


class SmartPostResponse(BaseModel):
    original: str
    improved_content: str
    hashtags: List[str]
    engagement_score: int
    score_reason: str
    best_time: str


# ── Scheduling ───────────────────────────────────────────────────────────────

class PostCreate(BaseModel):
    content: str
    platform: PlatformEnum
    scheduled_at: datetime
    engagement_score: Optional[int] = None
    score_reason: Optional[str] = None
    media_url: Optional[str] = None


class PostOut(BaseModel):
    id: int
    content: str
    platform: str
    scheduled_at: datetime
    media_url: Optional[str] = None
    status: str
    created_at: datetime
    engagement_score: Optional[int]
    score_reason: Optional[str]

    model_config = {"from_attributes": True}


# ── Status update ─────────────────────────────────────────────────────────────

class StatusUpdate(BaseModel):
    status: str

    @field_validator("status")
    @classmethod
    def valid_status(cls, v: str) -> str:
        allowed = {"scheduled", "posted", "failed"}
        if v not in allowed:
            raise ValueError(f"Status must be one of {allowed}")
        return v


# ── Analytics ─────────────────────────────────────────────────────────────────

class PlatformStats(BaseModel):
    platform: str
    count: int
    avg_score: Optional[float]


class AnalyticsResponse(BaseModel):
    total_posts: int
    average_engagement_score: Optional[float]
    posts_by_platform: List[PlatformStats]
