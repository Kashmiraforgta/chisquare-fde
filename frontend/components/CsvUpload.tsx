"use client";
import { useRef, useState } from "react";
import clsx from "clsx";
import { api } from "@/lib/api";
import type { CsvBatchResult } from "@/lib/types";

interface Props {
  onBatchComplete: () => void;
}

const STATUS_COLOR: Record<string, string> = {
  AUTO_QUALIFIED: "text-emerald",
  NEEDS_REVIEW: "text-amber",
  REJECTED: "text-rose",
  APPROVED: "text-indigo",
  error: "text-rose",
};

export function CsvUpload({ onBatchComplete }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CsvBatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function processFile(file: File) {
    if (!file.name.endsWith(".csv")) {
      setError("File must be a .csv");
      return;
    }
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await api.ingestCsv(file);
      setResult(res);
      onBatchComplete();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={clsx(
          "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
          dragging
            ? "border-indigo bg-indigo-muted"
            : "border-base-500 hover:border-base-400 bg-base-800"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleChange}
        />
        {loading ? (
          <div className="space-y-2">
            <div className="text-sm text-slate-400">Processing rows…</div>
            <div className="w-full h-1 bg-base-600 rounded overflow-hidden">
              <div className="h-full bg-indigo animate-pulse w-2/3" />
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-sm text-slate-400">
              Drop a CSV file here, or click to browse
            </p>
            <p className="text-xs text-slate-600 font-mono">
              columns: source, raw_text, external_id (optional)
            </p>
          </div>
        )}
      </div>

      {/* Sample CSV download hint */}
      <p className="text-xs text-slate-600">
        Need a template?{" "}
        <button
          onClick={() => {
            const content = `source,raw_text,external_id\nemail,"Hi I'm Aarav from Northstar Robotics (northstar.ai). Need a custom workflow integration by next month, budget $12k. Reach me at aarav@northstar.ai",ext-001\nform,"BUY CHEAP FOLLOWERS NOW CLICK HERE!!!",\ndm,"looking for help with a billing bug on our account, no email attached",ext-003`;
            const blob = new Blob([content], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "sample_leads.csv";
            a.click();
          }}
          className="text-indigo hover:underline"
        >
          Download sample CSV
        </button>
      </p>

      {error && (
        <div className="text-sm text-rose bg-rose-muted border border-rose/30 rounded px-3 py-2">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-3">
          {/* Summary row */}
          <div className="flex gap-6 text-sm border border-base-600 rounded bg-base-800 px-4 py-3">
            <Stat label="Total" value={result.total} />
            <Stat label="Processed" value={result.succeeded} color="text-emerald" />
            <Stat label="Failed" value={result.failed} color={result.failed > 0 ? "text-rose" : "text-slate-500"} />
          </div>

          {/* Per-row results */}
          <div className="border border-base-600 rounded overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-base-600 bg-base-700">
                  <th className="text-left px-3 py-2 text-slate-500 font-medium w-10">Row</th>
                  <th className="text-left px-3 py-2 text-slate-500 font-medium">Status</th>
                  <th className="text-left px-3 py-2 text-slate-500 font-medium font-mono">Lead ID / Error</th>
                </tr>
              </thead>
              <tbody>
                {result.results.map((r) => (
                  <tr key={r.row} className="border-b border-base-700 last:border-0">
                    <td className="px-3 py-2 font-mono text-slate-500">{r.row}</td>
                    <td className="px-3 py-2">
                      <span className={clsx("font-mono", STATUS_COLOR[r.status] || "text-slate-400")}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-400 truncate max-w-xs">
                      {r.lead_id || r.error || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color = "text-slate-200" }: { label: string; value: number; color?: string }) {
  return (
    <div>
      <div className={clsx("text-base font-medium font-mono", color)}>{value}</div>
      <div className="text-xs text-slate-500">{label}</div>
    </div>
  );
}
