"use client";

import { useState } from "react";
import { CheckCircle2, Info, Lock, RefreshCw } from "lucide-react";

const SAMPLE_PURPOSES = [
  {
    code: "order_fulfillment",
    title: "Order Fulfillment & Shipping",
    description: "Processing order items, billing confirmation, and courier updates.",
    legal_basis: "contract",
    requires_choice: false,
    categories: ["Full Name", "Shipping Address"],
  },
  {
    code: "personalized_recommendations",
    title: "Personalized Storefront Recommendations",
    description: "Tailoring product suggestions based on recent browsing.",
    legal_basis: "consent",
    requires_choice: true,
    categories: ["Browsing History", "Cart Preferences"],
  },
  {
    code: "marketing_campaigns",
    title: "Promotional Offers & Seasonal Emails",
    description: "Sending discount alerts and loyalty campaign updates.",
    legal_basis: "consent",
    requires_choice: true,
    categories: ["Email", "Segment Tag"],
  },
];

export function InteractiveLifecyclePreview() {
  const [decisions, setDecisions] = useState<Record<string, "granted" | "refused">>({
    personalized_recommendations: "granted",
    marketing_campaigns: "refused",
  });
  const [eventLog, setEventLog] = useState<Array<{ time: string; code: string; status: string }>>([
    { time: "Initial", code: "personalized_recommendations", status: "granted" },
    { time: "Initial", code: "marketing_campaigns", status: "refused" },
  ]);

  function togglePurpose(code: string) {
    const next = decisions[code] === "granted" ? "refused" : "granted";
    setDecisions((prev) => ({ ...prev, [code]: next }));
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setEventLog((prev) => [{ time: now, code, status: next }, ...prev.slice(0, 4)]);
  }

  return (
    <div className="rounded-[6px] border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            Interactive Purpose Preview
          </p>
          <p className="text-sm font-semibold">RetailMart Notice v2 — Sample Simulation</p>
        </div>
        <span className="rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
          Demo data
        </span>
      </div>

      <div className="space-y-3 p-4">
        {SAMPLE_PURPOSES.map((purpose) => {
          const isGranted = decisions[purpose.code] === "granted";
          return (
            <div
              key={purpose.code}
              className="rounded-[6px] border border-slate-200 bg-slate-50/60 p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">{purpose.title}</h4>
                  <p className="mt-1 text-xs text-slate-600">{purpose.description}</p>
                </div>

                {purpose.requires_choice ? (
                  <button
                    type="button"
                    onClick={() => togglePurpose(purpose.code)}
                    className={`shrink-0 rounded-[6px] border px-3 py-1 text-xs font-semibold transition-colors ${
                      isGranted
                        ? "border-blue-700 bg-blue-700 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {isGranted ? "Granted" : "Refused"}
                  </button>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                    <Lock className="h-3 w-3" />
                    Information only
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="rounded-[6px] border border-blue-200 bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                  Basis: {purpose.legal_basis}
                </span>
                {purpose.categories.map((c) => (
                  <span
                    key={c}
                    className="rounded-[6px] border border-slate-200 bg-white px-2 py-0.5 text-slate-600"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          );
        })}

        <div className="rounded-[6px] border border-slate-200 bg-slate-900 p-3 text-xs text-slate-200">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1.5">
              <RefreshCw className="h-3 w-3 text-teal-400" />
              Append-Only ConsentEvent Ledger Preview
            </span>
            <span className="flex items-center gap-1 text-teal-400">
              <CheckCircle2 className="h-3 w-3" />
              HMAC Webhook Ready
            </span>
          </div>
          <div className="space-y-1 font-mono text-[11px]">
            {eventLog.map((ev, i) => (
              <div key={`${ev.time}-${ev.code}-${i}`} className="flex justify-between">
                <span className="text-slate-400">[{ev.time}] {ev.code}</span>
                <span className={ev.status === "granted" ? "text-teal-300" : "text-amber-300"}>
                  consent.{ev.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          Only consent-based purposes are rendered as toggles; contractual and statutory purposes remain informational.
        </p>
      </div>
    </div>
  );
}
