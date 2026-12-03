"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { api } from "@/lib/api";
import type { Lead, ExtractedLead, IntentType, UrgencyType } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { ConfidenceBar } from "@/components/ConfidenceBar";

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editFields, setEditFields] = useState<Partial<ExtractedLead>>({});
  const [acting, setActing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryMsg, setRetryMsg] = useState<string | null>(null);

  async function load() {
    try {
      const l = await api.getLead(id);
      setLead(l);
      setEditFields({
        contact_name: l.contact_name ?? "",
        email: l.email ?? "",
        company_name: l.company_name ?? "",
        company_domain: l.company_domain ?? "",
        budget: l.budget ?? "",
        intent: l.intent,
        urgency: l.urgency,
        summary: l.summary,
        confidence_score: l.confidence_score,
        missing_fields: l.missing_fields,
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [id]);

  async function handleAction(action: "approve" | "reject") {
    if (!lead) return;
    setActing(true);
    try {
      const extracted = editing
        ? ({
            contact_name: editFields.contact_name || null,
            email: editFields.email || null,
            company_name: editFields.company_name || null,
            company_domain: editFields.company_domain || null,
            budget: editFields.budget || null,
            intent: (editFields.intent as IntentType) || lead.intent,
            urgency: (editFields.urgency as UrgencyType) || lead.urgency,
            summary: editFields.summary || lead.summary,
            confidence_score: lead.confidence_score,
            missing_fields: lead.missing_fields,
          } as ExtractedLead)
        : undefined;
      await api.reviewLead(lead.id, action, extracted);
      await load();
      setEditing(false);
    } finally {
      setActing(false);
    }
  }

  async function handleRetryWebhook() {
    if (!lead) return;
    setRetrying(true);
    setRetryMsg(null);
    try {
      const r = await api.retryWebhook(lead.id);
      setRetryMsg(r.success ? `Delivered: ${r.response}` : `Failed: ${r.response}`);
      await load();
    } finally {
      setRetrying(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-base-900 flex items-center justify-center">
        <p className="text-slate-500 text-sm">Loading lead…</p>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="min-h-screen bg-base-900 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="text-slate-400">Lead not found.</p>
          <Link href="/" className="text-indigo text-sm hover:underline">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isReviewable = lead.status === "NEEDS_REVIEW";
  const canRetry =
    lead.status === "AUTO_QUALIFIED" || lead.status === "APPROVED";

  return (
    <div className="min-h-screen bg-base-900 text-slate-200">
      {/* Header */}
      <header className="border-b border-base-700 px-6 py-4 flex items-center gap-4">
        <Link
          href="/"
          className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
        >
          ← Pipeline
        </Link>
        <div className="flex items-center gap-3 flex-1">
          <h1 className="text-base font-semibold truncate">
            {lead.company_name || lead.contact_name || "Unknown lead"}
          </h1>
          <StatusBadge status={lead.status} />
        </div>
        <span className="font-mono text-2xs text-slate-600 hidden sm:block">
          {lead.id}
        </span>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Raw input */}
        <Section title="Raw input">
          <pre className="text-sm text-slate-300 font-sans whitespace-pre-wrap leading-relaxed bg-base-800 border border-base-600 rounded p-4 max-h-48 overflow-y-auto">
            {lead.raw_text}
          </pre>
          <div className="mt-2 flex gap-4 text-xs text-slate-500">
            <span>
              Source: <span className="font-mono text-slate-400">{lead.source}</span>
            </span>
            {lead.external_id && (
              <span>
                External ID:{" "}
                <span className="font-mono text-slate-400">{lead.external_id}</span>
              </span>
            )}
            <span>
              Received:{" "}
              <span className="text-slate-400">
                {new Date(lead.created_at).toLocaleString()}
              </span>
            </span>
          </div>
        </Section>

        {/* Extracted fields */}
        <Section
          title="Extracted fields"
          action={
            isReviewable ? (
              <button
                onClick={() => setEditing((e) => !e)}
                className="text-xs text-indigo hover:underline"
              >
                {editing ? "Cancel edit" : "Edit fields"}
              </button>
            ) : null
          }
        >
          {editing ? (
            <div className="grid grid-cols-2 gap-3">
              <EditField
                label="Contact name"
                value={editFields.contact_name ?? ""}
                onChange={(v) => setEditFields((f) => ({ ...f, contact_name: v }))}
              />
              <EditField
                label="Email"
                value={editFields.email ?? ""}
                onChange={(v) => setEditFields((f) => ({ ...f, email: v }))}
                mono
              />
              <EditField
                label="Company name"
                value={editFields.company_name ?? ""}
                onChange={(v) => setEditFields((f) => ({ ...f, company_name: v }))}
              />
              <EditField
                label="Company domain"
                value={editFields.company_domain ?? ""}
                onChange={(v) => setEditFields((f) => ({ ...f, company_domain: v }))}
                mono
              />
              <EditField
                label="Budget"
                value={editFields.budget ?? ""}
                onChange={(v) => setEditFields((f) => ({ ...f, budget: v }))}
              />
              <div>
                <label className="text-xs text-slate-500 block mb-1">Intent</label>
                <select
                  value={editFields.intent ?? lead.intent}
                  onChange={(e) =>
                    setEditFields((f) => ({ ...f, intent: e.target.value as IntentType }))
                  }
                  className="w-full bg-base-800 border border-base-600 rounded px-2 py-1.5 text-sm font-mono text-slate-200 focus:border-indigo focus:outline-none"
                >
                  {["SALES", "PARTNERSHIP", "SUPPORT", "SPAM", "UNKNOWN"].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <FieldRow label="Contact" value={lead.contact_name} />
              <FieldRow label="Email" value={lead.email} mono />
              <FieldRow label="Company" value={lead.company_name} />
              <FieldRow label="Domain" value={lead.company_domain} mono />
              <FieldRow label="Intent" value={lead.intent} mono />
              <FieldRow label="Urgency" value={lead.urgency} mono />
              <FieldRow label="Budget" value={lead.budget} />
              <div className="col-span-2">
                <span className="text-slate-500 text-xs">Summary</span>
                <p className="text-slate-300 text-sm mt-0.5">{lead.summary || "—"}</p>
              </div>
              <div>
                <span className="text-slate-500 text-xs block mb-1">Confidence</span>
                <ConfidenceBar score={lead.confidence_score} />
              </div>
              {lead.missing_fields.length > 0 && (
                <div>
                  <span className="text-slate-500 text-xs block mb-1">Missing</span>
                  <div className="flex gap-1 flex-wrap">
                    {lead.missing_fields.map((f) => (
                      <span
                        key={f}
                        className="font-mono text-2xs px-1.5 py-0.5 rounded bg-amber-muted text-amber border border-amber/20"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Section>

        {/* Enrichment */}
        <Section title="Enrichment">
          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <BoolRow label="Domain valid" value={lead.domain_valid} />
            <BoolRow label="Website live" value={lead.website_live} />
            <BoolRow label="Free email" value={lead.is_free_email} invertColor />
            {lead.website_status_code != null && (
              <FieldRow
                label="HTTP status"
                value={String(lead.website_status_code)}
                mono
              />
            )}
            {lead.website_title && (
              <div className="col-span-2">
                <FieldRow label="Page title" value={lead.website_title} />
              </div>
            )}
          </div>
          {lead.enrichment_errors.length > 0 && (
            <div className="mt-3 space-y-1">
              {lead.enrichment_errors.map((e, i) => (
                <p key={i} className="text-xs text-rose font-mono">
                  {e}
                </p>
              ))}
            </div>
          )}
        </Section>

        {/* Routing */}
        <Section title="Routing">
          <p className="text-sm text-slate-300">{lead.routing_reason}</p>
          <p className="text-xs text-slate-500 mt-1">
            Last updated: {new Date(lead.updated_at).toLocaleString()}
          </p>
        </Section>

        {/* Webhook */}
        <Section title="Outbound webhook">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-300">
                Delivery:{" "}
                <span
                  className={
                    lead.webhook_delivered ? "text-emerald" : "text-slate-500"
                  }
                >
                  {lead.webhook_delivered ? "Delivered" : "Not delivered"}
                </span>
              </p>
              {lead.webhook_response && (
                <p className="font-mono text-xs text-slate-500 mt-1">
                  {lead.webhook_response}
                </p>
              )}
              {retryMsg && (
                <p className="text-xs text-slate-400 mt-1">{retryMsg}</p>
              )}
            </div>
            {canRetry && (
              <button
                onClick={handleRetryWebhook}
                disabled={retrying}
                className="text-xs px-3 py-1.5 rounded border border-base-500 text-slate-400 hover:border-indigo hover:text-indigo transition-colors disabled:opacity-40"
              >
                {retrying ? "Retrying…" : "Retry webhook"}
              </button>
            )}
          </div>
        </Section>

        {/* Review actions */}
        {isReviewable && (
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => handleAction("approve")}
              disabled={acting}
              className="px-5 py-2 rounded text-sm font-medium bg-emerald-muted text-emerald border border-emerald/30 hover:bg-emerald hover:text-base-900 transition-colors disabled:opacity-40"
            >
              {acting ? "…" : "Approve lead"}
            </button>
            <button
              onClick={() => handleAction("reject")}
              disabled={acting}
              className="px-5 py-2 rounded text-sm font-medium bg-rose-muted text-rose border border-rose/30 hover:bg-rose hover:text-base-900 transition-colors disabled:opacity-40"
            >
              {acting ? "…" : "Reject"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-base-600 rounded-lg bg-base-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-medium text-slate-500 uppercase tracking-widest">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
}

function FieldRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | null;
  mono?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 text-xs w-24 shrink-0 pt-0.5">{label}</span>
      <span
        className={clsx(
          "text-slate-200 truncate",
          mono && "font-mono text-xs",
          !value && "text-slate-600 italic"
        )}
      >
        {value || "—"}
      </span>
    </div>
  );
}

function BoolRow({
  label,
  value,
  invertColor,
}: {
  label: string;
  value: boolean;
  invertColor?: boolean;
}) {
  const positive = invertColor ? !value : value;
  return (
    <div className="flex gap-2 items-center">
      <span className="text-slate-500 text-xs w-24 shrink-0">{label}</span>
      <span
        className={clsx(
          "font-mono text-xs",
          positive ? "text-emerald" : "text-rose"
        )}
      >
        {value ? "true" : "false"}
      </span>
    </div>
  );
}

function EditField({
  label,
  value,
  onChange,
  mono,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  mono?: boolean;
}) {
  return (
    <div>
      <label className="text-xs text-slate-500 block mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(
          "w-full bg-base-900 border border-base-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:border-indigo focus:outline-none transition-colors",
          mono && "font-mono"
        )}
      />
    </div>
  );
}
