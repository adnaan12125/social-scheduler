# PostMind - AI Social Post Scheduler and Optimizer

> An intelligent, full-stack social media scheduling system powered by **Gemini AI** -- built with FastAPI, PostgreSQL, and a premium dark-mode UI.

---

## Project Structure

```
Social Scheduler/
├── main.py                     # FastAPI entry point
├── requirements.txt            # Python dependencies
├── .env.example                # Environment variable template
├── .gitignore
└── app/
    ├── core/
    │   └── config.py           # Pydantic settings (reads .env)
    ├── db/
    │   └── database.py         # SQLAlchemy engine + session
    ├── models/
    │   └── post.py             # ORM model: scheduled_posts
    ├── schemas/
    │   └── post.py             # Pydantic request/response schemas
    ├── services/
    │   ├── llm_service.py      # Gemini AI integration
    │   └── post_service.py     # CRUD + analytics logic
    ├── routes/
    │   └── posts.py            # All API endpoints
    └── frontend/
        ├── index.html          # Single-page frontend
        ├── style.css           # Premium dark theme
        └── app.js              # Vanilla JS application
```

---

## Features

| Feature                     | Description                                              |
|-----------------------------|----------------------------------------------------------|
| **Content Enhancement**     | Rewrites draft to match platform tone and best practices |
| **Hashtag Generation**      | 5-8 relevant, trending hashtags                          |
| **Engagement Scoring**      | 1-10 score with one-line rationale                       |
| **Best Time Suggestion**    | Platform-specific optimal posting window                 |
| **Multi-Platform Convert**  | Single content to LinkedIn + Twitter + Instagram versions|
| **Media Upload**            | Attach images or videos to scheduled posts               |
| **Analytics Dashboard**     | Total posts, average score, per-platform breakdown       |

---

## Tech Stack

| Layer      | Technology                        |
|------------|-----------------------------------|
| Backend    | Python 3.11+, FastAPI             |
| Database   | PostgreSQL 14+, SQLAlchemy ORM    |
| AI         | Google Gemini (generativeai SDK)  |
| Frontend   | Vanilla HTML/CSS/JS, dark theme   |

---

## Setup Instructions

### 1. Prerequisites

- Python 3.11 or higher
- PostgreSQL 14 or higher
- pip (latest)

### 2. Clone the repository

```bash
git clone https://github.com/adnaan12125/social-scheduler.git
cd social-scheduler
```

### 3. Create and activate virtual environment

**Windows (PowerShell):**
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Create PostgreSQL database

```sql
-- Run in psql or pgAdmin
CREATE DATABASE social_scheduler;
```

### 6. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your actual values:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/social_scheduler
GEMINI_API_KEY=your_gemini_api_key_here
```

> **Get a Gemini API key:** https://aistudio.google.com/app/apikey (free tier available)

### 7. Run the server

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The server will **automatically create the `scheduled_posts` table** on first startup.

### 8. Open the app

| URL                          | Description        |
|------------------------------|--------------------|
| http://localhost:8000        | Web UI             |
| http://localhost:8000/docs   | Swagger / OpenAPI  |
| http://localhost:8000/redoc  | ReDoc              |

---

## API Endpoints

### POST `/api/posts/smart` -- AI Enrichment

```bash
curl -X POST http://localhost:8000/api/posts/smart \
  -H "Content-Type: application/json" \
  -d '{"content": "Just launched our new product!", "platform": "LinkedIn"}'
```

**Response:**
```json
{
  "original": "Just launched our new product!",
  "improved_content": "Thrilled to announce our latest product launch...",
  "hashtags": ["#ProductLaunch", "#Innovation"],
  "engagement_score": 8,
  "score_reason": "Strong hook with clear value proposition",
  "best_time": "Tuesday 10:00-11:00 AM"
}
```

### POST `/api/posts` -- Schedule a Post

```bash
curl -X POST http://localhost:8000/api/posts \
  -H "Content-Type: application/json" \
  -d '{
    "content": "My post content",
    "platform": "Twitter",
    "scheduled_at": "2026-04-16T10:00:00",
    "engagement_score": 8,
    "score_reason": "High relevance"
  }'
```

### GET `/api/posts/upcoming` -- Upcoming Posts

```bash
curl http://localhost:8000/api/posts/upcoming
```

### GET `/api/posts` -- All Posts

```bash
curl http://localhost:8000/api/posts
```

### GET `/api/posts/analytics` -- Analytics

```bash
curl http://localhost:8000/api/posts/analytics
```

**Response:**
```json
{
  "total_posts": 12,
  "average_engagement_score": 7.4,
  "posts_by_platform": [
    {"platform": "LinkedIn", "count": 5, "avg_score": 8.2},
    {"platform": "Twitter", "count": 4, "avg_score": 7.0},
    {"platform": "Instagram", "count": 3, "avg_score": 6.8}
  ]
}
```

### PATCH `/api/posts/{id}/status` -- Update Status

```bash
curl -X PATCH http://localhost:8000/api/posts/1/status \
  -H "Content-Type: application/json" \
  -d '{"status": "posted"}'
```

Valid statuses: `scheduled` | `posted` | `failed`

### POST `/api/posts/convert` -- Multi-Platform Conversion

```bash
curl -X POST http://localhost:8000/api/posts/convert \
  -H "Content-Type: application/json" \
  -d '{"content": "We just hit 1M users!", "platform": "LinkedIn"}'
```

### POST `/api/posts/upload-media` -- Upload Media

```bash
curl -X POST http://localhost:8000/api/posts/upload-media \
  -F "file=@image.jpg"
```

---

## Frontend Sections

| Section              | Features                                                                     |
|----------------------|------------------------------------------------------------------------------|
| **Smart Generator**  | Draft input, platform selector, before/after comparison, score badge, hashtag cloud |
| **Scheduler**        | Form with prefill from generator, datetime picker, media upload, success toast |
| **Upcoming Posts**   | 7-day view, status update buttons (Mark Posted / Failed)                     |
| **Analytics**        | Total posts, average score, per-platform breakdown, all-posts list           |

---

## Database Schema

```sql
CREATE TABLE scheduled_posts (
    id               SERIAL PRIMARY KEY,
    content          TEXT        NOT NULL,
    platform         TEXT        NOT NULL,
    scheduled_at     TIMESTAMP   NOT NULL,
    status           TEXT        DEFAULT 'scheduled',
    created_at       TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    engagement_score INT,
    score_reason     TEXT,
    media_url        VARCHAR(255)
);
```

> Table is created automatically by SQLAlchemy on server start -- no migrations needed.

---

## Troubleshooting

| Issue                             | Fix                                                                 |
|-----------------------------------|---------------------------------------------------------------------|
| `psycopg2` install error          | Use `psycopg2-binary` (already in requirements)                     |
| `GEMINI_API_KEY` not found        | Ensure `.env` file exists in the project root                       |
| DB connection refused             | Check PostgreSQL is running and credentials in `.env` are correct   |
| LLM timeout                       | Gemini free tier has rate limits; retry after a few seconds          |
| CORS error in browser             | Server already has `allow_origins=["*"]`; check server is running   |

---

## License

This project is open source and available under the [MIT License](LICENSE).
