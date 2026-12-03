"""Shared helpers that don't belong to a single service layer."""
from __future__ import annotations

from backend.core.models import (
    ExtractedLead,
    EnrichmentResult,
    IntentType,
    LeadResponse,
    LeadStatus,
    UrgencyType,
)


def db_row_to_response(row: dict) -> LeadResponse:
    """Convert a raw Supabase row dict into a LeadResponse model."""
    return LeadResponse(
        lead_id=row["id"],
        status=LeadStatus(row["status"]),
        extracted=ExtractedLead(
            contact_name=row.get("contact_name"),
            email=row.get("email"),
            company_name=row.get("company_name"),
            company_domain=row.get("company_domain"),
            intent=IntentType(row.get("intent", "UNKNOWN")),
            urgency=UrgencyType(row.get("urgency", "LOW")),
            budget=row.get("budget"),
            summary=row.get("summary", ""),
            confidence_score=float(row.get("confidence_score", 0.0)),
            missing_fields=row.get("missing_fields") or [],
        ),
        enrichment=EnrichmentResult(
            domain_valid=bool(row.get("domain_valid", False)),
            is_free_email=bool(row.get("is_free_email", False)),
            website_live=bool(row.get("website_live", False)),
            website_status_code=row.get("website_status_code"),
            website_title=row.get("website_title"),
            enrichment_errors=row.get("enrichment_errors") or [],
        ),
        routing_reason=row.get("routing_reason", ""),
    )
