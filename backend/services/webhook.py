"""Outbound webhook delivery with retry logging."""
from __future__ import annotations
import logging
from typing import Optional

import httpx

from backend.services.database import get_webhook_url, update_webhook_status

logger = logging.getLogger(__name__)


async def deliver_webhook(lead_id: str, payload: dict) -> tuple[bool, str]:
    """POST payload to configured webhook URL. Returns (success, response_text)."""
    url = await get_webhook_url()
    if not url or not url.strip():
        msg = "No outbound webhook URL configured"
        logger.info("Webhook skip for lead %s: %s", lead_id, msg)
        return False, msg

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json=payload)
            success = resp.status_code < 400
            response_text = f"{resp.status_code}: {resp.text[:200]}"
            await update_webhook_status(lead_id, success, response_text)
            if not success:
                logger.warning("Webhook delivery failed for lead %s: %s", lead_id, response_text)
            return success, response_text
    except Exception as exc:
        msg = f"Webhook error: {str(exc)[:200]}"
        logger.error("Webhook exception for lead %s: %s", lead_id, msg)
        await update_webhook_status(lead_id, False, msg)
        return False, msg
