import type { Lead, LeadResponse, CsvBatchResult, ExtractedLead } from "./types";

// On Vercel both frontend and backend share the same origin.
// In local dev set NEXT_PUBLIC_API_URL=http://localhost:8000
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

async function apiFetch(path: string, options?: RequestInit) {
  const url = `${API_BASE}${path}`;
  const isFormData = options?.body instanceof FormData;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(
      typeof err.detail === "string"
        ? err.detail
        : err.error ?? `HTTP ${res.status}`
    );
  }
  return res.json();
}

export const api = {
  // ── Ingest ──────────────────────────────────────────────────────────────
  ingestForm(raw_text: string, source: string): Promise<LeadResponse> {
    const form = new FormData();
    form.append("raw_text", raw_text);
    form.append("source", source);
    return apiFetch("/api/ingest/form", { method: "POST", body: form });
  },

  ingestWebhook(raw_text: string, source: string): Promise<LeadResponse> {
    return apiFetch("/api/ingest", {
      method: "POST",
      body: JSON.stringify({ raw_text, source }),
    });
  },

  ingestCsv(file: File): Promise<CsvBatchResult> {
    const form = new FormData();
    form.append("file", file);
    return apiFetch("/api/ingest/csv", { method: "POST", body: form });
  },

  // ── Leads ────────────────────────────────────────────────────────────────
  listLeads(status?: string): Promise<{ leads: Lead[]; count: number }> {
    const qs = status && status !== "ALL" ? `?status=${status}` : "";
    return apiFetch(`/api/leads${qs}`);
  },

  getLead(id: string): Promise<Lead> {
    return apiFetch(`/api/leads/${id}`);
  },

  reviewLead(
    id: string,
    action: "approve" | "reject",
    extracted?: ExtractedLead
  ): Promise<Lead> {
    return apiFetch(`/api/leads/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ action, extracted: extracted ?? null }),
    });
  },

  retryWebhook(id: string): Promise<{ success: boolean; response: string }> {
    return apiFetch(`/api/leads/${id}/retry-webhook`, { method: "POST" });
  },

  exportCsvUrl(status?: string): string {
    const qs = status && status !== "ALL" ? `?status=${status}` : "";
    return `${API_BASE}/api/leads/export/csv${qs}`;
  },

  // ── Settings ─────────────────────────────────────────────────────────────
  getWebhookUrl(): Promise<{ outbound_webhook_url: string }> {
    return apiFetch("/api/settings/webhook");
  },

  setWebhookUrl(
    url: string
  ): Promise<{ outbound_webhook_url: string; updated: boolean }> {
    return apiFetch("/api/settings/webhook", {
      method: "POST",
      body: JSON.stringify({ outbound_webhook_url: url }),
    });
  },
};
