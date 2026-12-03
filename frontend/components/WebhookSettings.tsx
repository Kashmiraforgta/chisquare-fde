"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export function WebhookSettings() {
  const [url, setUrl] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.getWebhookUrl().then((r) => setUrl(r.outbound_webhook_url || ""));
  }, []);

  async function save() {
    setLoading(true);
    setSaved(false);
    try {
      await api.setWebhookUrl(url);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Qualified and approved leads POST to this URL automatically.
      </p>
      <div className="flex gap-2">
        <input
          type="url"
          value={url}
          onChange={(e) => { setUrl(e.target.value); setSaved(false); }}
          placeholder="https://webhook.site/your-id"
          className="flex-1 bg-base-800 border border-base-600 rounded px-3 py-2 text-sm font-mono text-slate-200 placeholder-slate-600 focus:border-indigo focus:outline-none transition-colors"
        />
        <button
          onClick={save}
          disabled={loading}
          className="px-4 py-2 rounded text-sm font-medium bg-indigo hover:bg-indigo-hover text-white transition-colors disabled:opacity-50"
        >
          {loading ? "Saving…" : saved ? "Saved ✓" : "Save"}
        </button>
      </div>
    </div>
  );
}
