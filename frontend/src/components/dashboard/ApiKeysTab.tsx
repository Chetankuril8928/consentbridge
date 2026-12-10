"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface ApiKeyItem {
  id: string;
  name: string;
  key_type: "publishable" | "secret";
  prefix: string;
  publishable_key: string | null;
  allowed_origins: string[];
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}

export function ApiKeysTab({
  apiKeys,
  canAdmin,
  onReload,
}: {
  apiKeys: ApiKeyItem[];
  canAdmin: boolean;
  onReload: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [keyType, setKeyType] = useState<"publishable" | "secret">("publishable");
  const [origins, setOrigins] = useState("http://localhost:3001, http://localhost:3000");
  const [createdOnce, setCreatedOnce] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function createKey(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCreatedOnce(null);
    try {
      const res = await apiFetch<{ raw_key_once: string }>("/api-keys/", {
        method: "POST",
        body: JSON.stringify({
          name,
          key_type: keyType,
          allowed_origins:
            keyType === "publishable"
              ? origins.split(",").map((s) => s.trim()).filter(Boolean)
              : [],
        }),
      });
      setCreatedOnce(res.raw_key_once);
      setName("");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key.");
    }
  }

  async function toggleKey(k: ApiKeyItem) {
    await apiFetch(`/api-keys/${k.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !k.is_active }),
    });
    await onReload();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">API Keys &amp; Origin Restrictions</h2>
        <p className="text-xs text-slate-500">
          Publishable keys (<code>pk_...</code>) are restricted to registered browser origins.
          Secret keys (<code>sk_...</code>) are displayed once and stored only as SHA-256 hashes.
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {createdOnce && (
        <div className="rounded-[6px] border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-amber-900">
              New API Key Created — Copy Now (Secret keys are never shown again)
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdOnce);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-[6px] border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <code className="mt-2 block break-all text-sm font-semibold text-slate-900">
            {createdOnce}
          </code>
        </div>
      )}

      {canAdmin && (
        <form onSubmit={createKey} className="space-y-4 rounded-[6px] border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-blue-700" />
            Generate New Key
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Key Label</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Checkout Widget Key"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Key Type</label>
              <select
                value={keyType}
                onChange={(e) => setKeyType(e.target.value as "publishable" | "secret")}
                className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="publishable">Publishable (Browser SDK)</option>
                <option value="secret">Secret (Server-to-Server)</option>
              </select>
            </div>
            {keyType === "publishable" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Allowed Origins (comma-separated)
                </label>
                <input
                  required
                  value={origins}
                  onChange={(e) => setOrigins(e.target.value)}
                  className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            )}
          </div>
          <button
            type="submit"
            className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Create API Key
          </button>
        </form>
      )}

      <div className="space-y-3">
        {apiKeys.map((k) => (
          <div key={k.id} className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-slate-200 bg-white p-4">
            <div>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-bold text-slate-900">{k.name}</span>
                <span className="rounded-[6px] border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                  {k.key_type}
                </span>
                <span
                  className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                    k.is_active
                      ? "border-teal-200 bg-teal-50 text-teal-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {k.is_active ? "Active" : "Revoked"}
                </span>
              </div>
              <div className="mt-1 font-mono text-xs text-slate-600">
                {k.publishable_key ? k.publishable_key : `${k.prefix}•••••••••••••••• (hashed)`}
              </div>
              {k.key_type === "publishable" && (
                <div className="mt-1 text-[11px] text-slate-500">
                  Allowed origins: {(k.allowed_origins || []).join(", ") || "None"}
                </div>
              )}
            </div>

            {canAdmin && (
              <button
                type="button"
                onClick={() => toggleKey(k)}
                className="rounded-[6px] border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {k.is_active ? "Revoke" : "Reactivate"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
