"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export interface ConsentRecordItem {
  id: string;
  principal: { external_ref: string; email: string; full_name: string };
  purpose: { code: string; title: string; legal_basis: string };
  notice_version_number: number;
  status: string;
  source: string;
  updated_at: string;
}

export interface ConsentEventItem {
  id: string;
  principal_ref: string;
  principal_email: string;
  purpose_code: string;
  purpose_title: string;
  notice_version_number: number;
  event_type: string;
  source: string;
  occurred_at: string;
}

export function ConsentsTab({
  records,
  events,
}: {
  records: ConsentRecordItem[];
  events: ConsentEventItem[];
}) {
  const [view, setView] = useState<"records" | "events">("records");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredRecords = records.filter((r) => {
    const matchesStatus = statusFilter === "all" || r.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      r.principal.external_ref.toLowerCase().includes(q) ||
      r.principal.email.toLowerCase().includes(q) ||
      r.purpose.title.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const filteredEvents = events.filter((ev) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      ev.principal_ref.toLowerCase().includes(q) ||
      ev.principal_email.toLowerCase().includes(q) ||
      ev.purpose_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Consent Records &amp; Event Ledger</h2>
          <p className="text-xs text-slate-500">
            Inspect current consent states per person and purpose alongside the append-only ConsentEvent ledger.
          </p>
        </div>

        <div className="flex rounded-[6px] border border-slate-300 bg-white p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setView("records")}
            className={`rounded-[4px] px-3 py-1.5 ${
              view === "records" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            Current Records ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setView("events")}
            className={`rounded-[4px] px-3 py-1.5 ${
              view === "events" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            Append-Only Events ({events.length})
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by customer ref, email, or purpose..."
            className="w-full rounded-[6px] border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
          />
        </div>
        {view === "records" && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-[6px] border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="granted">Granted</option>
            <option value="refused">Refused</option>
            <option value="withdrawn">Withdrawn</option>
          </select>
        )}
      </div>

      <div className="rounded-[6px] border border-slate-200 bg-white p-4 overflow-x-auto">
        {view === "records" ? (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Principal Ref</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Purpose</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Notice</th>
                <th className="py-2 pr-4">Source</th>
                <th className="py-2">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((rec) => (
                <tr key={rec.id}>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                    {rec.principal.external_ref}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-700">{rec.principal.email}</td>
                  <td className="py-2.5 pr-4 text-slate-800">{rec.purpose.title}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold ${
                        rec.status === "granted"
                          ? "border-teal-200 bg-teal-50 text-teal-800"
                          : rec.status === "withdrawn"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-slate-200 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">v{rec.notice_version_number}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{rec.source}</td>
                  <td className="py-2.5 text-slate-500">
                    {new Date(rec.updated_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Occurred At</th>
                <th className="py-2 pr-4">Principal</th>
                <th className="py-2 pr-4">Purpose</th>
                <th className="py-2 pr-4">Event</th>
                <th className="py-2 pr-4">Notice</th>
                <th className="py-2">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEvents.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {new Date(ev.occurred_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-800">{ev.principal_ref}</td>
                  <td className="py-2.5 pr-4 text-slate-800">{ev.purpose_title}</td>
                  <td className="py-2.5 pr-4 font-semibold text-blue-700">{ev.event_type}</td>
                  <td className="py-2.5 pr-4">v{ev.notice_version_number}</td>
                  <td className="py-2.5 text-slate-600">{ev.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
