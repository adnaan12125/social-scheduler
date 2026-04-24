import json
import re
import logging
import google.generativeai as genai
from app.core.config import settings

logger = logging.getLogger(__name__)

genai.configure(api_key=settings.GEMINI_API_KEY)
_model = genai.GenerativeModel("models/gemini-2.5-flash")


def _call(prompt: str) -> str:
    """Send a prompt and return cleaned text."""
    try:
        response = _model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        logger.error(f"Gemini API error: {e}")
        raise


def _extract_json(text: str) -> dict:
    """Extract the first JSON object from a markdown-wrapped LLM response."""
    # Strip ```json ... ``` fences if present
    cleaned = re.sub(r"```(?:json)?\s*", "", text).replace("```", "").strip()
    # Find first {...} block
    match = re.search(r"\{.*\}", cleaned, re.DOTALL)
    if not match:
        raise ValueError(f"No JSON object found in LLM response:\n{text}")
    return json.loads(match.group())


def generate_smart_post(content: str, platform: str) -> dict:
    """
    Single Gemini call that returns all four enrichments:
      improved_content, hashtags, engagement_score, score_reason, best_time
    """
    prompt = f"""
You are an expert social media strategist. A user has written a draft post for {platform}.

Draft post:
\"\"\"{content}\"\"\"

Your task — respond with a single valid JSON object (no markdown, no extra text):

{{
  "improved_content": "<rewritten post optimised for {platform} tone, length and best practices>",
  "hashtags": ["<hashtag1>", "<hashtag2>", ..., "<up to 8 hashtags>"],
  "engagement_score": <integer 1-10>,
  "score_reason": "<one concise sentence explaining the score>",
  "best_time": "<recommended day + time range to post on {platform}, e.g. 'Tuesday 10:00–11:00 AM'>"
}}

Rules:
- improved_content must be ready-to-publish, not a meta-description.
- hashtags must start with #.
- engagement_score must be a plain integer (no quotes).
- Respond with ONLY the JSON object.
"""
    raw = _call(prompt)
    data = _extract_json(raw)

    # Normalise types
    data["engagement_score"] = int(data.get("engagement_score", 5))
    data["hashtags"] = [
        h if h.startswith("#") else f"#{h}" for h in data.get("hashtags", [])
    ]
    return data


def convert_for_platforms(content: str) -> dict:
    """
    Convert one piece of content into LinkedIn, Twitter, and Instagram versions.
    Bonus feature.
    """
    prompt = f"""
You are an expert social media strategist. Convert the following content into
platform-specific versions. Respond with ONLY a valid JSON object.

Content:
\"\"\"{content}\"\"\"

{{
  "LinkedIn": "<professional, insight-driven version>",
  "Twitter": "<punchy version ≤280 chars, with 2-3 hashtags>",
  "Instagram": "<visual storytelling version with emojis and 5-8 hashtags>"
}}
"""
    raw = _call(prompt)
    return _extract_json(raw)
