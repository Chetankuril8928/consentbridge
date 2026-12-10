"use client";

import { useState } from "react";
import { FileCheck2, Lock, Plus, Send } from "lucide-react";
import { apiFetch, NoticeVersion, Purpose } from "@/lib/api";

export function NoticesTab({
  notices,
  purposes,
  canEdit,
  onReload,
}: {
  notices: NoticeVersion[];
  purposes: Purpose[];
  canEdit: boolean;
  onReload: () => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>(
    purposes.filter((p) => p.is_active).map((p) => p.id)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function togglePurpose(id: string) {
    setSelectedPurposes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await apiFetch("/notices/", {
        method: "POST",
        body: JSON.stringify({
          title,
          summary,
          body,
          purpose_ids: selectedPurposes,
        }),
      });
      setTitle("");
      setSummary("");
      setBody("");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create draft notice.");
    } finally {
      setSaving(false);
    }
  }

  async function publishNotice(id: string) {
    setError("");
    try {
      await apiFetch(`/notices/${id}/publish/`, { method: "POST" });
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish notice.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Privacy Notice Versions</h2>
        <p className="text-xs text-slate-500">
          Published notices freeze an immutable snapshot of linked purposes and archive any previous published notice.
        </p>
      </div>

      {error && (
        <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {canEdit && (
        <form onSubmit={createDraft} className="space-y-4 rounded-[6px] border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-blue-700" />
            Create Draft Notice Version
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Notice Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Customer Privacy Notice"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Short Summary</label>
              <input
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Summary of changes in this version"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Notice Body</label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Plain-language explanation of processing and contact rights..."
              className="w-full rounded-[6px] border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Attach Active Purposes</label>
            <div className="flex flex-wrap gap-2">
              {purposes.filter((p) => p.is_active).map((p) => {
                const active = selectedPurposes.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePurpose(p.id)}
                    className={`rounded-[6px] border px-3 py-1 text-xs font-medium ${
                      active
                        ? "border-blue-700 bg-blue-50 text-blue-800"
                        : "border-slate-300 bg-white text-slate-600"
                    }`}
                  >
                    {p.title} ({p.legal_basis})
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-[6px] bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Saving draft..." : "Save Draft Version"}
          </button>
        </form>
      )}

      <div className="space-y-3">
        {notices.map((n) => (
          <div key={n.id} className="rounded-[6px] border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-blue-700" />
                  <h3 className="text-sm font-bold text-slate-900">
                    v{n.version_number} — {n.title}
                  </h3>
                  <span
                    className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      n.status === "published"
                        ? "border-teal-200 bg-teal-50 text-teal-800"
                        : n.status === "draft"
                        ? "border-blue-200 bg-blue-50 text-blue-800"
                        : "border-slate-200 bg-slate-100 text-slate-600"
                    }`}
                  >
                    {n.status}
                  </span>
                  {n.status !== "draft" && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="h-3 w-3" /> Immutable
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-medium text-slate-700">{n.summary}</p>
                <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                {n.purpose_snapshot?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {n.purpose_snapshot.map((ps) => (
                      <span
                        key={ps.code}
                        className="rounded-[6px] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {ps.title} ({ps.legal_basis})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {canEdit && n.status === "draft" && (
                <button
                  type="button"
                  onClick={() => publishNotice(n.id)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  Publish Notice
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
