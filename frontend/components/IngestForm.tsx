"use client";
import { useState } from "react";
import clsx from "clsx";
import { api } from "@/lib/api";
import type { LeadResponse } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

const SOURCES = ["email", "form", "dm", "transcript"] as const;

const PRESETS = [
  {
    label: "High-intent sales",
    source: "email" as const,
    text: `fwd: hi!! got your contact from a friend. we run a 40-person logistics startup called FreightPulse (freightpulse.com) and our ops team is drowning in manual whatsapp orders. can we hop on a call this week? need to fix this before Q1. - Neha, neha@freightpulse.com`,
  },
  {
    label: "Incomplete / free email",
    source: "dm" as const,
    text: `hey do u guys build custom ai agents? we might need one for our clinic soon, let me know pricing. reach me at doc.rahul99@gmail.com`,
  },
  {
    label: "Spam",
    source: "form" as const,
    text: `BUY CHEAP FOLLOWERS NOW CLICK HERE!!!`,
  },
];

interface Props {
  onLeadCreated: (id: string) => void;
}

export function IngestForm({ onLeadCreated }: Props) {
  const [source, setSource] = useState<string>("email");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LeadResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await api.ingestForm(text, source);
      setResult(res);
      onLeadCreated(res.lead_id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setSource(preset.source);
    setText(preset.text);
    setResult(null);
    setError(null);
  }

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => applyPreset(p)}
            className="text-xs px-3 py-1.5 rounded border border-base-500 text-slate-400 hover:border-indigo hover:text-indigo transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Source selector */}
        <div className="flex gap-2">
          {SOURCES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSource(s)}
              className={clsx(
                "text-xs px-3 py-1.5 rounded border font-mono transition-colors",
                source === s
                  ? "border-indigo bg-indigo-muted text-indigo"
                  : "border-base-500 text-slate-500 hover:border-base-400 hover:text-slate-400"
              )}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Text area */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste an email, DM, form submission, or transcript…"
          rows={5}
          className="w-full bg-base-800 border border-base-600 rounded px-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 font-sans resize-none focus:border-indigo focus:outline-none transition-colors"
        />

        <button
          type="submit"
          disabled={loading || !text.trim()}
          className={clsx(
            "px-5 py-2 rounded text-sm font-medium transition-colors",
            loading || !text.trim()
              ? "bg-base-600 text-slate-500 cursor-not-allowed"
              : "bg-indigo hover:bg-indigo-hover text-white"
          )}
        >
          {loading ? "Processing…" : "Process lead"}
        </button>
      </form>

      {error && (
        <div className="text-sm text-rose bg-rose-muted border border-rose/30 rounded px-3 py-2">
          {error}
        </div>
      )}

      {result && (
        <div className="border border-base-600 rounded bg-base-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <StatusBadge status={result.status} />
            <span className="font-mono text-2xs text-slate-500">{result.lead_id}</span>
          </div>
          {result.extracted.summary && (
            <p className="text-sm text-slate-300">{result.extracted.summary}</p>
          )}
          <p className="text-xs text-slate-500">{result.routing_reason}</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
            {result.extracted.contact_name && (
              <Row label="Contact" value={result.extracted.contact_name} />
            )}
            {result.extracted.email && (
              <Row label="Email" value={result.extracted.email} mono />
            )}
            {result.extracted.company_name && (
              <Row label="Company" value={result.extracted.company_name} />
            )}
            {result.extracted.budget && (
              <Row label="Budget" value={result.extracted.budget} />
            )}
            <Row
              label="Confidence"
              value={`${Math.round(result.extracted.confidence_score * 100)}%`}
              mono
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 w-16 shrink-0">{label}</span>
      <span className={clsx("text-slate-200 truncate", mono && "font-mono")}>
        {value}
      </span>
    </div>
  );
}
