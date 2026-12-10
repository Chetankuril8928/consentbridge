"use client";

import { useState } from "react";
import { Plus, RefreshCw, Send, Webhook } from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface WebhookEndpointItem {
  id: string;
  url: string;
  description: string;
  events: string[];
  is_active: boolean;
  signing_secret_preview: string;
  created_at: string;
}

export interface WebhookDeliveryItem {
  id: string;
  endpoint_url: string;
  event_type: string;
  status: "pending" | "delivered" | "retrying" | "failed";
  attempt_count: number;
  max_attempts: number;
  response_status: number | null;
  last_error: string;
  created_at: string;
}

export function WebhooksTab({
  endpoints,
  deliveries,
  canAdmin,
  canCompliance,
  onReload,
}: {
  endpoints: WebhookEndpointItem[];
  deliveries: WebhookDeliveryItem[];
  canAdmin: boolean;
  canCompliance: boolean;
  onReload: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [secretOnce, setSecretOnce] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function addEndpoint(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSecretOnce(null);
    try {
      const res = await apiFetch<{ signing_secret_once: string }>("/webhooks/", {
        method: "POST",
        body: JSON.stringify({
          url,
          description,
          events: ["consent.granted", "consent.refused", "consent.withdrawn"],
        }),
      });
      setSecretOnce(res.signing_secret_once);
      setUrl("");
      setDescription("");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register webhook endpoint.");
    }
  }

  async function sendTest(id: string) {
    await apiFetch(`/webhooks/${id}/test/`, { method: "POST" });
    await onReload();
  }

  async function retryDelivery(id: string) {
    await apiFetch(`/webhook-deliveries/${id}/retry/`, { method: "POST" });
    await onReload();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Webhooks &amp; Delivery Queue</h2>
        <p className="text-xs text-slate-500">
          Deliveries are signed with HMAC-SHA256 (<code>X-ConsentBridge-Signature</code>) and retried with exponential back-off.
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {secretOnce && (
        <div className="rounded-[6px] border border-amber-300 bg-amber-50 p-4 text-xs">
          <div className="font-bold text-amber-900">Endpoint Signing Secret (Save Now)</div>
          <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
            {secretOnce}
          </code>
        </div>
      )}

      {canAdmin && (
        <form onSubmit={addEndpoint} className="space-y-3 rounded-[6px] border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-blue-700" />
            Register Webhook Endpoint
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">HTTPS Receiver URL</label>
              <input
                required
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://api.yourcompany.com/webhooks/consent"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="CRM Opt-out Sync"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Add Webhook Endpoint
          </button>
        </form>
      )}

      <div className="space-y-3">
        {endpoints.map((ep) => (
          <div key={ep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-slate-200 bg-white p-4">
            <div>
              <div className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-blue-700" />
                <span className="font-mono text-xs font-bold text-slate-900">{ep.url}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {ep.description || "Consent webhook"} • Secret: <code>{ep.signing_secret_preview}</code>
              </div>
            </div>
            {canAdmin && (
              <button
                type="button"
                onClick={() => sendTest(ep.id)}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Send className="h-3.5 w-3.5 text-blue-700" />
                Send Test Delivery
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-[6px] border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Delivery Queue &amp; Logs</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Event</th>
                <th className="py-2 pr-4">Endpoint</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Attempts</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="py-2 pr-4 text-slate-500">{new Date(d.created_at).toLocaleString()}</td>
                  <td className="py-2 pr-4 font-mono font-semibold text-slate-800">{d.event_type}</td>
                  <td className="py-2 pr-4 font-mono text-slate-600">{d.endpoint_url}</td>
                  <td className="py-2 pr-4">
                    <span
                      className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                        d.status === "delivered"
                          ? "border-teal-200 bg-teal-50 text-teal-800"
                          : d.status === "retrying"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-red-200 bg-red-50 text-red-700"
                      }`}
                    >
                      {d.status} {d.response_status ? `(${d.response_status})` : ""}
                    </span>
                  </td>
                  <td className="py-2 pr-4">
                    {d.attempt_count}/{d.max_attempts}
                  </td>
                  <td className="py-2">
                    {canCompliance && d.status !== "delivered" && (
                      <button
                        type="button"
                        onClick={() => retryDelivery(d.id)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <RefreshCw className="h-3 w-3" /> Retry
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
