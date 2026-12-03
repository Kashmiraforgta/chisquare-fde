"use client";
import { useEffect, useState, useCallback } from "react";
import clsx from "clsx";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Lead, LeadStatus } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { IntentBadge } from "./IntentBadge";
import { ConfidenceBar } from "./ConfidenceBar";

const FILTERS: { label: string; value: string }[] = [
  { label: "All", value: "ALL" },
  { label: "Auto-qualified", value: "AUTO_QUALIFIED" },
  { label: "Needs review", value: "NEEDS_REVIEW" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
];

interface Props {
  refreshTrigger?: number;
}

export function LeadTable({ refreshTrigger }: Props) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { leads } = await api.listLeads(filter);
      setLeads(leads);
    } catch {
      // silent — will show empty state
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load, refreshTrigger]);

  const exportUrl = api.exportCsvUrl(filter);

  return (
    <div className="space-y-3">
      {/* Filter bar + export */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={clsx(
                "text-xs px-3 py-1.5 rounded transition-colors",
                filter === f.value
                  ? "bg-indigo text-white"
                  : "text-slate-400 hover:text-slate-200 hover:bg-base-700"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button
            onClick={load}
            className="text-xs px-3 py-1.5 rounded border border-base-500 text-slate-400 hover:border-base-400 hover:text-slate-200 transition-colors"
          >
            Refresh
          </button>
          <a
            href={exportUrl}
            download
            className="text-xs px-3 py-1.5 rounded border border-base-500 text-slate-400 hover:border-indigo hover:text-indigo transition-colors"
          >
            Export CSV
          </a>
        </div>
      </div>

      {/* Table */}
      <div className="border border-base-600 rounded overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-600">Loading…</div>
        ) : leads.length === 0 ? (
          <div className="py-12 text-center space-y-1">
            <p className="text-sm text-slate-500">No leads here yet.</p>
            <p className="text-xs text-slate-600">
              Submit a lead using the form above to get started.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-base-600 bg-base-700">
                <Th>Company</Th>
                <Th>Contact</Th>
                <Th>Status</Th>
                <Th>Intent</Th>
                <Th>Confidence</Th>
                <Th>Source</Th>
                <Th>Received</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <LeadRow key={lead.id} lead={lead} onUpdate={load} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Th({ children }: { children?: React.ReactNode }) {
  return (
    <th className="text-left px-3 py-2 text-xs text-slate-500 font-medium">
      {children}
    </th>
  );
}

function LeadRow({ lead, onUpdate }: { lead: Lead; onUpdate: () => void }) {
  const [acting, setActing] = useState(false);

  async function handleAction(action: "approve" | "reject") {
    setActing(true);
    try {
      await api.reviewLead(lead.id, action);
      onUpdate();
    } finally {
      setActing(false);
    }
  }

  const time = new Date(lead.created_at).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <tr className="border-b border-base-700 last:border-0 hover:bg-base-800 transition-colors group">
      <td className="px-3 py-2.5">
        <div className="font-medium text-slate-200 truncate max-w-[140px]">
          {lead.company_name || <span className="text-slate-600 italic">Unknown</span>}
        </div>
        {lead.company_domain && (
          <div className="font-mono text-2xs text-slate-500 truncate">
            {lead.company_domain}
          </div>
        )}
      </td>
      <td className="px-3 py-2.5">
        <div className="text-slate-300 truncate max-w-[120px]">
          {lead.contact_name || <span className="text-slate-600 italic">—</span>}
        </div>
        {lead.email && (
          <div className="font-mono text-2xs text-slate-500 truncate">
            {lead.email}
          </div>
        )}
      </td>
      <td className="px-3 py-2.5">
        <StatusBadge status={lead.status as LeadStatus} />
      </td>
      <td className="px-3 py-2.5">
        <IntentBadge intent={lead.intent} />
      </td>
      <td className="px-3 py-2.5">
        <ConfidenceBar score={lead.confidence_score} />
      </td>
      <td className="px-3 py-2.5">
        <span className="font-mono text-2xs text-slate-500">{lead.source}</span>
      </td>
      <td className="px-3 py-2.5">
        <span className="text-xs text-slate-500">{time}</span>
      </td>
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {lead.status === "NEEDS_REVIEW" && (
            <>
              <ActionBtn
                label="Approve"
                color="text-emerald hover:bg-emerald-muted"
                disabled={acting}
                onClick={() => handleAction("approve")}
              />
              <ActionBtn
                label="Reject"
                color="text-rose hover:bg-rose-muted"
                disabled={acting}
                onClick={() => handleAction("reject")}
              />
            </>
          )}
          <Link
            href={`/lead/${lead.id}`}
            className="text-xs px-2 py-1 rounded text-slate-400 hover:bg-base-700 transition-colors"
          >
            View
          </Link>
        </div>
      </td>
    </tr>
  );
}

function ActionBtn({
  label,
  color,
  disabled,
  onClick,
}: {
  label: string;
  color: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "text-xs px-2 py-1 rounded transition-colors",
        disabled ? "opacity-40 cursor-not-allowed" : color
      )}
    >
      {label}
    </button>
  );
}
