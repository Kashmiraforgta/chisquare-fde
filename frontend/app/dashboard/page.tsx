"use client";
import { useState } from "react";
import { IngestForm } from "@/components/IngestForm";
import { CsvUpload } from "@/components/CsvUpload";
import { LeadTable } from "@/components/LeadTable";
import { WebhookSettings } from "@/components/WebhookSettings";

type Tab = "single" | "bulk";

export default function DashboardPage() {
  const [tab, setTab] = useState<Tab>("single");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  function refresh() {
    setRefreshTrigger((n) => n + 1);
  }

  return (
    <div className="min-h-screen bg-base-900 text-slate-200">
      {/* Top bar */}
      <header className="border-b border-base-700 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold tracking-tight">Lead Triage</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Intake · Extract · Enrich · Route
          </p>
        </div>
        <button
          onClick={() => setSettingsOpen((o) => !o)}
          className="text-xs px-3 py-1.5 rounded border border-base-500 text-slate-400 hover:border-indigo hover:text-indigo transition-colors"
        >
          {settingsOpen ? "Close settings" : "Webhook settings"}
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Settings panel */}
        {settingsOpen && (
          <section className="border border-base-600 rounded-lg bg-base-800 p-5">
            <h2 className="text-sm font-medium text-slate-300 mb-3">
              Outbound webhook
            </h2>
            <WebhookSettings />
          </section>
        )}

        {/* Ingest panel */}
        <section className="border border-base-600 rounded-lg bg-base-800">
          {/* Tab switcher */}
          <div className="flex border-b border-base-600">
            <TabBtn active={tab === "single"} onClick={() => setTab("single")}>
              Single lead
            </TabBtn>
            <TabBtn active={tab === "bulk"} onClick={() => setTab("bulk")}>
              Bulk CSV
            </TabBtn>
            <div className="flex-1 flex items-center justify-end pr-4">
              <span className="font-mono text-2xs text-slate-600">
                POST /api/ingest
              </span>
            </div>
          </div>

          <div className="p-5">
            {tab === "single" ? (
              <IngestForm onLeadCreated={refresh} />
            ) : (
              <CsvUpload onBatchComplete={refresh} />
            )}
          </div>
        </section>

        {/* Lead table */}
        <section>
          <h2 className="text-sm font-medium text-slate-400 mb-3">Pipeline</h2>
          <LeadTable refreshTrigger={refreshTrigger} />
        </section>
      </main>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={
        active
          ? "px-5 py-3 text-sm font-medium text-slate-200 border-b-2 border-indigo"
          : "px-5 py-3 text-sm text-slate-500 hover:text-slate-300 border-b-2 border-transparent transition-colors"
      }
    >
      {children}
    </button>
  );
}
