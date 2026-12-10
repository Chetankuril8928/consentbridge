"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Lock, Mail, RefreshCw, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { DemoBadge } from "@/components/DemoBadge";
import { apiFetch, Company, Purpose } from "@/lib/api";

interface PortalCompanyOption {
  id: string;
  name: string;
  slug: string;
  industry: string;
  is_demo: boolean;
}

interface PortalState {
  company: Company;
  principal: {
    id: string;
    external_ref: string;
    email: string;
    full_name: string;
  };
  active_notice: {
    version_number: number;
    title: string;
    summary: string;
    body: string;
  } | null;
  purposes: Purpose[];
  records: Array<{
    id: string;
    purpose: Purpose;
    status: "granted" | "refused" | "withdrawn";
    notice_version_number: number;
    source: string;
    updated_at: string;
  }>;
  events: Array<{
    id: string;
    purpose_code: string;
    purpose_title: string;
    event_type: string;
    notice_version_number: number;
    source: string;
    occurred_at: string;
  }>;
}

const DEMO_PRINCIPALS = [
  { slug: "retailmart", email: "ananya.sharma@example.demo", label: "RetailMart — Ananya Sharma" },
  { slug: "medicare-plus", email: "asha.menon@example.demo", label: "MediCare Plus — Asha Menon" },
  { slug: "edusmart", email: "vikram.das@example.demo", label: "EduSmart — Vikram Das" },
];

function PortalContent() {
  const searchParams = useSearchParams();
  const [companies, setCompanies] = useState<PortalCompanyOption[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(searchParams.get("company") || "retailmart");
  const [email, setEmail] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [portalState, setPortalState] = useState<PortalState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function checkSessionAndCompanies() {
    setLoading(true);
    try {
      const comps = await apiFetch<PortalCompanyOption[]>("/portal/companies/");
      setCompanies(comps);
      if (comps.length > 0 && !comps.some((c) => c.slug === selectedSlug)) {
        setSelectedSlug(comps[0].slug);
      }
      const existing = await apiFetch<PortalState>("/portal/consents/").catch(() => null);
      if (existing) {
        setPortalState(existing);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkSessionAndCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function requestMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSentMessage("");
    setSubmitting(true);
    try {
      const res = await apiFetch<{ detail: string }>("/portal/magic-link/", {
        method: "POST",
        body: JSON.stringify({ company_slug: selectedSlug, email }),
      });
      setSentMessage(res.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send sign-in link.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updatePurposeDecision(purposeCode: string, nextStatus: "granted" | "withdrawn") {
    setSubmitting(true);
    setError("");
    try {
      await apiFetch("/portal/consents/update/", {
        method: "POST",
        body: JSON.stringify({
          decisions: [{ purpose_code: purposeCode, status: nextStatus }],
        }),
      });
      const refreshed = await apiFetch<PortalState>("/portal/consents/");
      setPortalState(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update preference.");
    } finally {
      setSubmitting(false);
    }
  }

  async function signOutPortal() {
    await apiFetch("/portal/logout/", { method: "POST" });
    setPortalState(null);
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500">Loading Data Principal Portal...</div>;
  }

  if (portalState) {
    const recordMap = new Map(portalState.records.map((r) => [r.purpose.code, r]));
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-slate-200 bg-white p-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">
                {portalState.company.name} — Privacy Preferences
              </h1>
              <DemoBadge isDemo={portalState.company.is_demo} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as <strong>{portalState.principal.email}</strong> (Ref:{" "}
              <code>{portalState.principal.external_ref}</code>)
            </p>
          </div>
          <button
            type="button"
            onClick={signOutPortal}
            className="rounded-[6px] border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close Portal Session
          </button>
        </div>

        {error && (
          <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {portalState.active_notice && (
          <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
            <div className="flex items-center justify-between">
              <strong className="text-slate-900">
                {portalState.active_notice.title} (v{portalState.active_notice.version_number})
              </strong>
              <span className="text-xs text-slate-500">
                DPO: {portalState.company.dpo_email || "N/A"}
              </span>
            </div>
            <p className="mt-2">{portalState.active_notice.body}</p>
          </div>
        )}

        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">Processing Purposes</h2>
          {portalState.purposes.map((p) => {
            const rec = recordMap.get(p.code);
            const currentStatus = rec?.status || "not recorded";
            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-[6px] border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                    <span className="rounded-[6px] border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                      Basis: {p.legal_basis}
                    </span>
                    {rec && (
                      <span className="rounded-[6px] border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        Current: {currentStatus}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{p.description}</p>
                </div>

                {p.requires_choice ? (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={submitting || currentStatus === "granted"}
                      onClick={() => updatePurposeDecision(p.code, "granted")}
                      className={`rounded-[6px] px-3.5 py-1.5 text-xs font-semibold ${
                        currentStatus === "granted"
                          ? "bg-teal-700 text-white"
                          : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {currentStatus === "granted" ? "Granted" : "Grant Consent"}
                    </button>
                    <button
                      type="button"
                      disabled={submitting || currentStatus === "withdrawn"}
                      onClick={() => updatePurposeDecision(p.code, "withdrawn")}
                      className={`rounded-[6px] px-3.5 py-1.5 text-xs font-semibold ${
                        currentStatus === "withdrawn"
                          ? "bg-slate-800 text-white"
                          : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      }`}
                    >
                      {currentStatus === "withdrawn" ? "Withdrawn" : "Withdraw"}
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
                    <Lock className="h-3.5 w-3.5" />
                    Informational Only
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <RefreshCw className="h-4 w-4 text-blue-700" />
            Your Consent Event History
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase text-slate-500">
                  <th className="py-2 pr-4">Timestamp</th>
                  <th className="py-2 pr-4">Purpose</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Notice</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {portalState.events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-4 text-slate-500">
                      {new Date(ev.occurred_at).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4 font-medium text-slate-800">{ev.purpose_title}</td>
                    <td className="py-2 pr-4 font-semibold text-blue-700">{ev.event_type}</td>
                    <td className="py-2 pr-4">v{ev.notice_version_number}</td>
                    <td className="py-2 text-slate-600">{ev.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="lg:col-span-7">
        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-700" />
            <h1 className="text-xl font-bold text-slate-900">Data Principal Portal</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Select an organization and enter your email address to receive a one-time sign-in link
            to inspect or withdraw your consent preferences.
          </p>

          {error && (
            <div className="mt-4 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          {sentMessage && (
            <div className="mt-4 space-y-2 rounded-[6px] border border-teal-200 bg-teal-50 p-4 text-xs text-teal-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
                {sentMessage}
              </div>
              <p>
                In Docker development, open the local mail catcher at{" "}
                <a
                  href="http://localhost:8025"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline"
                >
                  http://localhost:8025
                </a>{" "}
                (or check the Django console log when running without Docker) and click the verification link.
              </p>
            </div>
          )}

          <form onSubmit={requestMagicLink} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Organization</label>
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.industry}){c.is_demo ? " — Demo data" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ananya.sharma@example.demo"
                className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {submitting ? "Sending verification link..." : "Send One-Time Verification Link"}
            </button>
          </form>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Seeded Demo Principals</h2>
            <DemoBadge isDemo />
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Click a demo customer profile to fill the form, then view the dispatched one-time link in Mailpit.
          </p>
          <div className="mt-4 space-y-2">
            {DEMO_PRINCIPALS.map((dp) => (
              <button
                key={dp.email}
                type="button"
                onClick={() => {
                  setSelectedSlug(dp.slug);
                  setEmail(dp.email);
                }}
                className="w-full rounded-[6px] border border-slate-200 bg-white p-3 text-left hover:border-blue-400"
              >
                <div className="text-xs font-semibold text-slate-900">{dp.label}</div>
                <div className="font-mono text-[11px] text-blue-700">{dp.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PortalPage() {
  return (
    <PublicShell>
      <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading portal...</div>}>
        <PortalContent />
      </Suspense>
    </PublicShell>
  );
}
