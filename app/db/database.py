from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Migration: Add media_url column if it doesn't exist
def ensure_media_column():
    try:
        inspector = inspect(engine)
        columns = [col['name'] for col in inspector.get_columns('scheduled_posts')]
        if 'media_url' not in columns:
            with engine.connect() as conn:
                conn.execute(text('ALTER TABLE scheduled_posts ADD COLUMN media_url VARCHAR(255) NULL'))
                conn.commit()
            logger.info("Added media_url column to scheduled_posts table")
    except Exception as e:
        logger.warning(f"Could not ensure media_url column: {e}")


# Run migration on module load
ensure_media_column()
