"""Supabase persistence layer."""
from __future__ import annotations
import logging
from datetime import datetime, timezone
from typing import Optional
import uuid

from supabase import create_client, Client

from backend.core.config import settings
from backend.core.models import ExtractedLead, EnrichmentResult, LeadStatus

logger = logging.getLogger(__name__)

_client: Optional[Client] = None


def get_client() -> Client:
    global _client
    if _client is None:
        _client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    return _client


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def save_lead(
    raw_text: str,
    source: str,
    extracted: ExtractedLead,
    enrichment: EnrichmentResult,
    status: LeadStatus,
    routing_reason: str,
    external_id: Optional[str] = None,
) -> str:
    lead_id = str(uuid.uuid4())
    db = get_client()

    record = {
        "id": lead_id,
        "source": source,
        "raw_text": raw_text,
        "external_id": external_id,
        "status": status.value,
        "contact_name": extracted.contact_name,
        "email": extracted.email,
        "company_name": extracted.company_name,
        "company_domain": extracted.company_domain,
        "intent": extracted.intent.value,
        "urgency": extracted.urgency.value,
        "budget": extracted.budget,
        "summary": extracted.summary,
        "confidence_score": extracted.confidence_score,
        "missing_fields": extracted.missing_fields,
        "domain_valid": enrichment.domain_valid,
        "is_free_email": enrichment.is_free_email,
        "website_live": enrichment.website_live,
        "website_status_code": enrichment.website_status_code,
        "website_title": enrichment.website_title,
        "enrichment_errors": enrichment.enrichment_errors,
        "routing_reason": routing_reason,
        "webhook_delivered": False,
        "webhook_response": None,
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
    }

    db.table("leads").insert(record).execute()
    return lead_id


async def get_lead(lead_id: str) -> Optional[dict]:
    db = get_client()
    res = db.table("leads").select("*").eq("id", lead_id).maybe_single().execute()
    return res.data


async def list_leads(status_filter: Optional[str] = None) -> list[dict]:
    db = get_client()
    query = db.table("leads").select("*").order("created_at", desc=True)
    if status_filter and status_filter != "ALL":
        query = query.eq("status", status_filter)
    res = query.execute()
    return res.data or []


async def update_lead_status(
    lead_id: str,
    status: LeadStatus,
    extracted: Optional[ExtractedLead] = None,
    routing_reason: Optional[str] = None,
) -> None:
    db = get_client()
    updates: dict = {
        "status": status.value,
        "updated_at": _now_iso(),
    }
    if routing_reason:
        updates["routing_reason"] = routing_reason
    if extracted:
        updates.update({
            "contact_name": extracted.contact_name,
            "email": extracted.email,
            "company_name": extracted.company_name,
            "company_domain": extracted.company_domain,
            "intent": extracted.intent.value,
            "urgency": extracted.urgency.value,
            "budget": extracted.budget,
            "summary": extracted.summary,
            "confidence_score": extracted.confidence_score,
            "missing_fields": extracted.missing_fields,
        })
    db.table("leads").update(updates).eq("id", lead_id).execute()


async def update_webhook_status(
    lead_id: str,
    delivered: bool,
    response_text: str,
) -> None:
    db = get_client()
    db.table("leads").update({
        "webhook_delivered": delivered,
        "webhook_response": response_text,
        "updated_at": _now_iso(),
    }).eq("id", lead_id).execute()


async def get_webhook_url() -> str:
    db = get_client()
    try:
        res = db.table("settings").select("value").eq("key", "outbound_webhook_url").maybe_single().execute()
        if res.data:
            return res.data.get("value", "")
    except Exception:
        pass
    return ""


async def set_webhook_url(url: str) -> None:
    db = get_client()
    db.table("settings").upsert({
        "key": "outbound_webhook_url",
        "value": url,
        "updated_at": _now_iso(),
    }).execute()


async def find_duplicate(raw_text: str) -> Optional[str]:
    """Return lead_id if near-duplicate exists (exact raw_text match)."""
    db = get_client()
    res = (
        db.table("leads")
        .select("id")
        .eq("raw_text", raw_text.strip())
        .limit(1)
        .execute()
    )
    if res.data:
        return res.data[0]["id"]
    return None
