import React from "react";

interface PurposeStat {
  code: string;
  title: string;
  legal_basis: string;
  granted: number;
  refused: number;
  withdrawn: number;
}

interface TrendDay {
  date: string;
  granted: number;
  refused: number;
  withdrawn: number;
  renewed: number;
}

export function PurposeBreakdownChart({ items }: { items: PurposeStat[] }) {
  const consentItems = items.filter((i) => i.legal_basis === "consent");
  if (consentItems.length === 0) {
    return (
      <div className="rounded-[6px] border border-slate-200 bg-white p-5 text-xs text-slate-500">
        No consent-based purposes with decisions yet.
      </div>
    );
  }

  return (
    <div className="rounded-[6px] border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Opt-In Posture by Purpose</h3>
          <p className="text-xs text-slate-500">Consent-based purposes only</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />Granted</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />Refused</span>
          <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />Withdrawn</span>
        </div>
      </div>

      <div className="mt-4 space-y-3.5">
        {consentItems.map((item) => {
          const total = item.granted + item.refused + item.withdrawn || 1;
          const gPct = (item.granted / total) * 100;
          const rPct = (item.refused / total) * 100;
          const wPct = (item.withdrawn / total) * 100;
          return (
            <div key={item.code}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-slate-800">{item.title}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {item.granted}G / {item.refused}R / {item.withdrawn}W
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-[6px] bg-slate-100">
                <div style={{ width: `${gPct}%` }} className="bg-teal-600" />
                <div style={{ width: `${rPct}%` }} className="bg-slate-400" />
                <div style={{ width: `${wPct}%` }} className="bg-amber-500" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EventTrendChart({ days }: { days: TrendDay[] }) {
  if (days.length === 0) {
    return (
      <div className="rounded-[6px] border border-slate-200 bg-white p-5 text-xs text-slate-500">
        No recent consent events in the past 14 days.
      </div>
    );
  }

  const totals = days.map((d) => d.granted + d.refused + d.withdrawn + d.renewed);
  const maxTotal = Math.max(...totals, 1);

  return (
    <div className="rounded-[6px] border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-900">Consent Events (Last 14 Days)</h3>
      <p className="text-xs text-slate-500">Daily recorded grants, refusals, renewals, and withdrawals</p>

      <div className="mt-5 flex h-36 items-end gap-2 border-b border-slate-200 pb-2">
        {days.map((d) => {
          const total = d.granted + d.refused + d.withdrawn + d.renewed;
          const heightPct = Math.max(8, Math.round((total / maxTotal) * 100));
          return (
            <div key={d.date} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] font-semibold text-slate-600">{total}</span>
              <div
                style={{ height: `${heightPct}%` }}
                title={`${d.date}: ${d.granted} granted, ${d.refused} refused, ${d.withdrawn} withdrawn`}
                className="w-full max-w-[32px] rounded-t-[4px] bg-blue-700"
              />
              <span className="text-[10px] text-slate-500">{d.date.slice(5)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
