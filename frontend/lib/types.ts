export type LeadStatus =
  | "AUTO_QUALIFIED"
  | "NEEDS_REVIEW"
  | "REJECTED"
  | "APPROVED";

export type IntentType =
  | "SALES"
  | "PARTNERSHIP"
  | "SUPPORT"
  | "SPAM"
  | "UNKNOWN";

export type UrgencyType = "HIGH" | "MEDIUM" | "LOW";

export interface ExtractedLead {
  contact_name: string | null;
  email: string | null;
  company_name: string | null;
  company_domain: string | null;
  intent: IntentType;
  urgency: UrgencyType;
  budget: string | null;
  summary: string;
  confidence_score: number;
  missing_fields: string[];
}

export interface EnrichmentResult {
  domain_valid: boolean;
  is_free_email: boolean;
  website_live: boolean;
  website_status_code: number | null;
  website_title: string | null;
  enrichment_errors: string[];
}

export interface Lead {
  id: string;
  source: string;
  raw_text: string;
  external_id: string | null;
  status: LeadStatus;
  contact_name: string | null;
  email: string | null;
  company_name: string | null;
  company_domain: string | null;
  intent: IntentType;
  urgency: UrgencyType;
  budget: string | null;
  summary: string;
  confidence_score: number;
  missing_fields: string[];
  domain_valid: boolean;
  is_free_email: boolean;
  website_live: boolean;
  website_status_code: number | null;
  website_title: string | null;
  enrichment_errors: string[];
  routing_reason: string;
  webhook_delivered: boolean;
  webhook_response: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeadResponse {
  lead_id: string;
  status: LeadStatus;
  extracted: ExtractedLead;
  enrichment: EnrichmentResult;
  routing_reason: string;
}

export interface CsvBatchResult {
  total: number;
  succeeded: number;
  failed: number;
  results: Array<{
    row: number;
    lead_id?: string;
    status: string;
    external_id?: string | null;
    routing_reason?: string;
    error?: string;
  }>;
}
