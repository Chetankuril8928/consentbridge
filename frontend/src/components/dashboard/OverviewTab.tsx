"use client";

import { Download, FileSpreadsheet, FileText, Users, CheckCircle2, Webhook, Shield } from "lucide-react";
import { API_BASE_URL, Company } from "@/lib/api";
import { PurposeBreakdownChart, EventTrendChart } from "./DashboardCharts";

export interface DashboardSummaryData {
  company: Company;
  metrics: {
    principals_count: number;
    purposes_count: number;
    consent_records_count: number;
    granted_count: number;
    refused_count: number;
    withdrawn_count: number;
    opt_in_rate: number;
    events_count: number;
    active_notice_version: number | null;
    webhooks_delivered: number;
    webhooks_retrying: number;
    webhooks_failed: number;
  };
  purpose_breakdown: Array<{
    code: string;
    title: string;
    legal_basis: string;
    granted: number;
    refused: number;
    withdrawn: number;
  }>;
  event_trend: Array<{
    date: string;
    granted: number;
    refused: number;
    withdrawn: number;
    renewed: number;
  }>;
  recent_audit_logs: Array<{
    id: string;
    actor_label: string;
    action: string;
    target_type: string;
    created_at: string;
  }>;
}

export function OverviewTab({ summary }: { summary: DashboardSummaryData }) {
  const m = summary.metrics;

  async function downloadReport(kind: "csv" | "pdf") {
    const res = await fetch(`${API_BASE_URL}/reports/consents.${kind}`, {
      credentials: "include",
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${summary.company.slug}-consents.${kind}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Compliance Overview</h2>
          <p className="text-xs text-slate-500">
            Active Notice: {m.active_notice_version ? `v${m.active_notice_version}` : "None published"} •{" "}
            Plan: <span className="capitalize">{summary.company.plan}</span>
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => downloadReport("csv")}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-teal-700" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => downloadReport("pdf")}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[6px] border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>DATA PRINCIPALS</span>
            <Users className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{m.principals_count}</div>
          <div className="mt-1 text-xs text-slate-500">{m.purposes_count} active purposes</div>
        </div>

        <div className="rounded-[6px] border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>OPT-IN RATE</span>
            <CheckCircle2 className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{m.opt_in_rate}%</div>
          <div className="mt-1 text-xs text-slate-500">
            {m.granted_count} granted / {m.refused_count} refused / {m.withdrawn_count} withdrawn
          </div>
        </div>

        <div className="rounded-[6px] border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>CONSENT EVENTS</span>
            <FileText className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{m.events_count}</div>
          <div className="mt-1 text-xs text-slate-500">{m.consent_records_count} current records</div>
        </div>

        <div className="rounded-[6px] border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>WEBHOOK DELIVERIES</span>
            <Webhook className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{m.webhooks_delivered}</div>
          <div className="mt-1 text-xs text-slate-500">
            {m.webhooks_retrying} retrying / {m.webhooks_failed} failed
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <PurposeBreakdownChart items={summary.purpose_breakdown} />
        <EventTrendChart days={summary.event_trend} />
      </div>

      <div className="rounded-[6px] border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">Recent Tenant Audit Activity</h3>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.recent_audit_logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-4 text-slate-500">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 font-mono text-slate-700">{log.actor_label}</td>
                  <td className="py-2 pr-4 font-semibold text-blue-700">{log.action}</td>
                  <td className="py-2 text-slate-600">{log.target_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
