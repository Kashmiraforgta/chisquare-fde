"""Settings routes: webhook URL configuration."""
from fastapi import APIRouter
from backend.core.models import WebhookSettings
from backend.services.database import get_webhook_url, set_webhook_url

router = APIRouter()


@router.get("/api/settings/webhook")
async def get_webhook_setting():
    url = await get_webhook_url()
    return {"outbound_webhook_url": url}


@router.post("/api/settings/webhook")
async def update_webhook_setting(body: WebhookSettings):
    await set_webhook_url(body.outbound_webhook_url)
    return {"outbound_webhook_url": body.outbound_webhook_url, "updated": True}
