"""LLM extraction via Google Gemini with strict Pydantic validation and retry."""
from __future__ import annotations
import json
import logging
import re
from typing import Optional

import google.generativeai as genai

from backend.core.config import settings
from backend.core.models import ExtractedLead, IntentType, UrgencyType

logger = logging.getLogger(__name__)

genai.configure(api_key=settings.gemini_api_key)
_model = genai.GenerativeModel("gemini-1.5-flash")

SYSTEM_PROMPT = """You are a lead data extractor for a B2B sales pipeline.

Given a raw inbound message, extract a JSON object with EXACTLY these keys:
{
  "contact_name": string or null,
  "email": string or null,
  "company_name": string or null,
  "company_domain": string or null,
  "intent": "SALES" | "PARTNERSHIP" | "SUPPORT" | "SPAM" | "UNKNOWN",
  "urgency": "HIGH" | "MEDIUM" | "LOW",
  "budget": string or null,
  "summary": string (1-2 sentences),
  "confidence_score": float between 0.0 and 1.0
}

Rules:
- Use null (not empty string) for unknown/missing values.
- confidence_score reflects how much actionable B2B lead info is present.
- For obvious spam/gibberish, set intent to SPAM and confidence_score <= 0.3.
- company_domain: extract or infer from email domain if possible, else null.
- Return ONLY valid JSON, no markdown fences, no extra text.
"""


def _parse_llm_json(text: str) -> Optional[dict]:
    """Extract JSON from LLM output, stripping any markdown fences."""
    text = text.strip()
    # Strip markdown code fences if present
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*```$", "", text, flags=re.IGNORECASE)
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # Attempt to find the first {...} block
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group())
            except json.JSONDecodeError:
                pass
    return None


def _build_missing_fields(data: dict) -> list[str]:
    nullable_fields = ["contact_name", "email", "company_name", "company_domain", "budget"]
    return [f for f in nullable_fields if data.get(f) is None]


async def extract_lead(raw_text: str, max_retries: int = 2) -> ExtractedLead:
    prompt = f"{SYSTEM_PROMPT}\n\nRaw message:\n{raw_text}"

    last_error: Optional[str] = None
    for attempt in range(max_retries + 1):
        try:
            response = _model.generate_content(prompt)
            raw_output = response.text
            parsed = _parse_llm_json(raw_output)
            if parsed is None:
                last_error = f"Could not parse JSON from LLM output: {raw_output[:200]}"
                logger.warning("Attempt %d: %s", attempt + 1, last_error)
                continue

            # Normalise enums defensively
            parsed["intent"] = parsed.get("intent", "UNKNOWN").upper()
            parsed["urgency"] = parsed.get("urgency", "LOW").upper()
            if parsed["intent"] not in [e.value for e in IntentType]:
                parsed["intent"] = "UNKNOWN"
            if parsed["urgency"] not in [e.value for e in UrgencyType]:
                parsed["urgency"] = "LOW"

            # Clamp confidence
            try:
                parsed["confidence_score"] = float(parsed.get("confidence_score", 0.0))
                parsed["confidence_score"] = max(0.0, min(1.0, parsed["confidence_score"]))
            except (TypeError, ValueError):
                parsed["confidence_score"] = 0.0

            parsed["missing_fields"] = _build_missing_fields(parsed)
            parsed.setdefault("summary", "")

            return ExtractedLead(**parsed)

        except Exception as exc:
            last_error = str(exc)
            logger.warning("LLM extraction attempt %d failed: %s", attempt + 1, exc)

    # Safe fallback — routes to NEEDS_REVIEW
    logger.error("All LLM attempts failed for input. Fallback used. Last error: %s", last_error)
    return ExtractedLead(
        summary="LLM extraction failed; manual review required.",
        confidence_score=0.0,
        missing_fields=["contact_name", "email", "company_name", "company_domain", "budget"],
    )
