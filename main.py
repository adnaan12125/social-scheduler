import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

from app.db.database import Base, engine
from app.routes import posts

# Create all tables on startup (graceful — won't crash if DB not yet available)
try:
    Base.metadata.create_all(bind=engine)
except Exception as _db_err:
    logging.warning(
        "Could not connect to database on startup: %s\n"
        "Make sure PostgreSQL is running and DATABASE_URL in .env is correct.",
        _db_err,
    )

app = FastAPI(
    title="AI Social Post Scheduler & Optimizer",
    description="Intelligent social media scheduling powered by Gemini AI",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routes
app.include_router(posts.router, prefix="/api")

# Serve frontend static files
frontend_dir = os.path.join(os.path.dirname(__file__), "app", "frontend")
if os.path.isdir(frontend_dir):
    app.mount("/static", StaticFiles(directory=frontend_dir), name="static")

    @app.get("/", include_in_schema=False)
    def serve_frontend():
        return FileResponse(os.path.join(frontend_dir, "index.html"))
else:
    logging.warning("Frontend directory not found at: %s", frontend_dir)
