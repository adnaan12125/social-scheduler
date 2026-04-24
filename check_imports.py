"""Import and route validation script."""
from app.core.config import settings
print("  OK  config — DB URL prefix:", settings.DATABASE_URL[:25] + "...")

from app.db.database import Base, engine, get_db
print("  OK  database")

from app.models.post import ScheduledPost
print("  OK  models — table:", ScheduledPost.__tablename__)

from app.schemas.post import (
    SmartPostRequest, SmartPostResponse,
    PostCreate, PostOut, StatusUpdate, AnalyticsResponse,
)
print("  OK  schemas")

from app.services.llm_service import generate_smart_post, convert_for_platforms
print("  OK  llm_service")

from app.services.post_service import (
    create_post, get_all_posts,
    get_upcoming_posts, update_post_status, get_analytics,
)
print("  OK  post_service")

from app.routes.posts import router
print("  OK  routes —", len(router.routes), "endpoints")

import main
print("  OK  main app:", main.app.title)

print()
print("All checks passed!")
