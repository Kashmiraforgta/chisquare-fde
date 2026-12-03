"""Deterministic triage routing."""
from __future__ import annotations

from core.models import ExtractedLead, EnrichmentResult, IntentType, LeadStatus


def route_lead(extracted: ExtractedLead, enrichment: EnrichmentResult) -> tuple[LeadStatus, str]:
    if extracted.intent == IntentType.SPAM:
        return LeadStatus.REJECTED, "Intent classified as SPAM."

    has_contact = bool(extracted.email or extracted.contact_name)
    has_company_signal = bool(extracted.company_name or extracted.company_domain)
    is_business_intent = extracted.intent in (IntentType.SALES, IntentType.PARTNERSHIP)
    high_confidence = extracted.confidence_score >= 0.75

    if not has_contact and not has_company_signal and not is_business_intent:
        return LeadStatus.REJECTED, "No actionable business request detected."

    has_valid_business_email = (
        extracted.email is not None
        and not enrichment.is_free_email
        and enrichment.domain_valid
    )
    has_live_website = enrichment.website_live

    if is_business_intent and high_confidence and has_contact and (has_valid_business_email or has_live_website):
        return LeadStatus.AUTO_QUALIFIED, (
            f"Intent={extracted.intent.value}, confidence={extracted.confidence_score:.2f}, "
            f"contact present, business domain verified."
        )

    reasons = []
    if not is_business_intent:
        reasons.append(f"intent={extracted.intent.value}")
    if not high_confidence:
        reasons.append(f"low confidence ({extracted.confidence_score:.2f})")
    if not has_contact:
        reasons.append("missing contact info")
    if enrichment.is_free_email:
        reasons.append("free email domain")
    if enrichment.enrichment_errors:
        reasons.append("enrichment errors")
    if not has_valid_business_email and not has_live_website:
        reasons.append("no verified business domain")

    reason_str = "; ".join(reasons) if reasons else "does not meet auto-qualify threshold"
    return LeadStatus.NEEDS_REVIEW, f"Routed to review: {reason_str}."
