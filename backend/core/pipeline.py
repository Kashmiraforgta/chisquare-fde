"""Core pipeline: extract → enrich → triage → persist → webhook."""
from __future__ import annotations
import logging
from typing import Optional

from backend.core.models import EnrichmentResult, ExtractedLead, LeadResponse, LeadStatus
from backend.core.utils import db_row_to_response
from backend.services import database, enrichment, llm, triage, webhook

logger = logging.getLogger(__name__)


async def run_pipeline(
    raw_text: str,
    source: str,
    external_id: Optional[str] = None,
    check_duplicate: bool = True,
) -> LeadResponse:
    raw_text = raw_text.strip()

    # Deduplication — return existing lead for identical raw_text
    if check_duplicate:
        existing_id = await database.find_duplicate(raw_text)
        if existing_id:
            existing = await database.get_lead(existing_id)
            if existing:
                logger.info("Duplicate detected, returning lead %s", existing_id)
                return db_row_to_response(existing)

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

    # 5. Fire outbound webhook for auto-qualified leads
    if status == LeadStatus.AUTO_QUALIFIED:
        await webhook.deliver_webhook(lead_id, response.model_dump())

    return response
