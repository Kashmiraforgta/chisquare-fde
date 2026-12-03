import type { Lead, LeadResponse, CsvBatchResult, ExtractedLead } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" ? "" : "http://localhost:8000");

async function apiFetch(path: string, options?: RequestInit) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  // Ingest
  ingestWebhook(raw_text: string, source: string): Promise<LeadResponse> {
    return apiFetch("/api/ingest", {
      method: "POST",
      body: JSON.stringify({ raw_text, source }),
    });
  },

  ingestForm(raw_text: string, source: string): Promise<LeadResponse> {
    const form = new FormData();
    form.append("raw_text", raw_text);
    form.append("source", source);
    return apiFetch("/api/ingest/form", { method: "POST", body: form });
  },

  ingestCsv(file: File): Promise<CsvBatchResult> {
    const form = new FormData();
    form.append("file", file);
    return apiFetch("/api/ingest/csv", { method: "POST", body: form });
  },

  // Leads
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
      body: JSON.stringify({ action, extracted }),
    });
  },

  retryWebhook(id: string): Promise<{ success: boolean; response: string }> {
    return apiFetch(`/api/leads/${id}/retry-webhook`, { method: "POST" });
  },

  exportCsv(status?: string): string {
    const qs = status && status !== "ALL" ? `?status=${status}` : "";
    return `${API_BASE}/api/leads/export/csv${qs}`;
  },

  // Settings
  getWebhookUrl(): Promise<{ outbound_webhook_url: string }> {
    return apiFetch("/api/settings/webhook");
  },

  setWebhookUrl(url: string): Promise<{ outbound_webhook_url: string; updated: boolean }> {
    return apiFetch("/api/settings/webhook", {
      method: "POST",
      body: JSON.stringify({ outbound_webhook_url: url }),
    });
  },
};
