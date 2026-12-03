"""Core pipeline: extract → enrich → triage → persist → webhook."""
from __future__ import annotations
import logging
from typing import Optional

from backend.core.models import ExtractedLead, EnrichmentResult, LeadResponse, LeadStatus
from backend.services import llm, enrichment, triage, database, webhook

logger = logging.getLogger(__name__)


async def run_pipeline(
    raw_text: str,
    source: str,
    external_id: Optional[str] = None,
    check_duplicate: bool = True,
) -> LeadResponse:
    raw_text = raw_text.strip()

    # Deduplication: return existing lead if same raw_text already processed
    if check_duplicate:
        existing_id = await database.find_duplicate(raw_text)
        if existing_id:
            existing = await database.get_lead(existing_id)
            if existing:
                logger.info("Duplicate detected, returning existing lead %s", existing_id)
                return _db_row_to_response(existing)

    # 1. LLM extraction
    extracted: ExtractedLead = await llm.extract_lead(raw_text)

    # 2. Live enrichment
    enrichment_result: EnrichmentResult = await enrichment.enrich_lead(
        email=extracted.email,
        company_domain=extracted.company_domain,
    )

    # 3. Deterministic triage
    status, routing_reason = triage.route_lead(extracted, enrichment_result)

    # 4. Persist
    lead_id = await database.save_lead(
        raw_text=raw_text,
        source=source,
        extracted=extracted,
        enrichment=enrichment_result,
        status=status,
        routing_reason=routing_reason,
        external_id=external_id,
    )

    response = LeadResponse(
        lead_id=lead_id,
        status=status,
        extracted=extracted,
        enrichment=enrichment_result,
        routing_reason=routing_reason,
    )

    # 5. Outbound webhook for auto-qualified leads
    if status == LeadStatus.AUTO_QUALIFIED:
        await webhook.deliver_webhook(lead_id, response.model_dump())

    return response


def _db_row_to_response(row: dict) -> LeadResponse:
    from backend.core.models import ExtractedLead, EnrichmentResult, IntentType, UrgencyType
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
            confidence_score=row.get("confidence_score", 0.0),
            missing_fields=row.get("missing_fields", []),
        ),
        enrichment=EnrichmentResult(
            domain_valid=row.get("domain_valid", False),
            is_free_email=row.get("is_free_email", False),
            website_live=row.get("website_live", False),
            website_status_code=row.get("website_status_code"),
            website_title=row.get("website_title"),
            enrichment_errors=row.get("enrichment_errors", []),
        ),
        routing_reason=row.get("routing_reason", ""),
    )
