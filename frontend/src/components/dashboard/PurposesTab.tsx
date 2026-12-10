"use client";

import { useState } from "react";
import { Plus, Lock, CheckCircle2 } from "lucide-react";
import { apiFetch, Purpose } from "@/lib/api";

export function PurposesTab({
  purposes,
  canEdit,
  onReload,
}: {
  purposes: Purpose[];
  canEdit: boolean;
  onReload: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState("Email, Full Name");
  const [legalBasis, setLegalBasis] = useState<Purpose["legal_basis"]>("consent");
  const [retentionDays, setRetentionDays] = useState(365);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function createPurpose(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiFetch("/purposes/", {
        method: "POST",
        body: JSON.stringify({
          code,
          title,
          description,
          data_categories: categories.split(",").map((s) => s.trim()).filter(Boolean),
          legal_basis: legalBasis,
          retention_days: Number(retentionDays),
        }),
      });
      setCode("");
      setTitle("");
      setDescription("");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purpose.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(p: Purpose) {
    try {
      await apiFetch(`/purposes/${p.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !p.is_active }),
      });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update purpose.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Processing Purposes</h2>
        <p className="text-xs text-slate-500">
          Only purposes with legal basis <code>consent</code> appear as interactive toggles in the widget and portal.
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {canEdit && (
        <form onSubmit={createPurpose} className="rounded-[6px] border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-blue-700" />
            Add New Purpose
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="sms_alerts"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="SMS Delivery Notifications"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Legal Basis</label>
              <select
                value={legalBasis}
                onChange={(e) => setLegalBasis(e.target.value as Purpose["legal_basis"])}
                className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="consent">Consent (Choice toggle)</option>
                <option value="contract">Contract (Informational only)</option>
                <option value="legal_obligation">Legal Obligation (Informational only)</option>
                <option value="legitimate_interest">Legitimate Interest (Informational only)</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Data Categories (comma-separated)</label>
              <input
                required
                value={categories}
                onChange={(e) => setCategories(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Retention (days)</label>
              <input
                type="number"
                min={1}
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain clearly what data is processed and why."
              className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create Purpose"}
          </button>
        </form>
      )}

      <div className="space-y-3">
        {purposes.map((p) => (
          <div key={p.id} className="rounded-[6px] border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                  <code className="rounded-[6px] bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    {p.code}
                  </code>
                  <span className="rounded-[6px] border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                    {p.legal_basis}
                  </span>
                  {p.requires_choice ? (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                      <CheckCircle2 className="h-3 w-3" /> Toggleable choice
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      <Lock className="h-3 w-3" /> Informational only
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{p.description}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.data_categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-[6px] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {cat}
                    </span>
                  ))}
                  <span className="rounded-[6px] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">
                    Retention: {p.retention_days} days
                  </span>
                </div>
              </div>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => toggleActive(p)}
                  className={`rounded-[6px] border px-3 py-1 text-xs font-semibold ${
                    p.is_active
                      ? "border-slate-300 text-slate-700 hover:bg-slate-50"
                      : "border-teal-300 bg-teal-50 text-teal-800"
                  }`}
                >
                  {p.is_active ? "Deactivate" : "Activate"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
