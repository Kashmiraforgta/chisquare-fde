from __future__ import annotations
from typing import Optional, List
from pydantic import BaseModel, field_validator
from enum import Enum


class SourceType(str, Enum):
    email = "email"
    form = "form"
    dm = "dm"
    transcript = "transcript"
    csv = "csv"
    webhook = "webhook"


class IntentType(str, Enum):
    SALES = "SALES"
    PARTNERSHIP = "PARTNERSHIP"
    SUPPORT = "SUPPORT"
    SPAM = "SPAM"
    UNKNOWN = "UNKNOWN"


class UrgencyType(str, Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class LeadStatus(str, Enum):
    AUTO_QUALIFIED = "AUTO_QUALIFIED"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    REJECTED = "REJECTED"
    APPROVED = "APPROVED"


# ---- Request models ----

class IngestRequest(BaseModel):
    source: Optional[str] = "webhook"
    raw_text: str
    external_id: Optional[str] = None

    @field_validator("raw_text")
    @classmethod
    def raw_text_must_be_nonempty(cls, v):
        if not isinstance(v, str) or not v.strip():
            raise ValueError("raw_text must be a non-empty string")
        return v


# ---- Extracted / Enrichment models ----

class ExtractedLead(BaseModel):
    contact_name: Optional[str] = None
    email: Optional[str] = None
    company_name: Optional[str] = None
    company_domain: Optional[str] = None
    intent: IntentType = IntentType.UNKNOWN
    urgency: UrgencyType = UrgencyType.LOW
    budget: Optional[str] = None
    summary: str = ""
    confidence_score: float = 0.0
    missing_fields: List[str] = []


class EnrichmentResult(BaseModel):
    domain_valid: bool = False
    is_free_email: bool = False
    website_live: bool = False
    website_status_code: Optional[int] = None
    website_title: Optional[str] = None
    enrichment_errors: List[str] = []


# ---- Response model ----

class LeadResponse(BaseModel):
    lead_id: str
    status: LeadStatus
    extracted: ExtractedLead
    enrichment: EnrichmentResult
    routing_reason: str


# ---- Review / approval ----

class ReviewAction(BaseModel):
    action: str  # "approve" | "reject"
    extracted: Optional[ExtractedLead] = None


# ---- Settings ----

class WebhookSettings(BaseModel):
    outbound_webhook_url: str


# ---- CSV row ----

class CsvRow(BaseModel):
    source: str
    raw_text: str
    external_id: Optional[str] = None
