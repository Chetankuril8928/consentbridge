"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Copy, Check, KeyRound } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { apiFetch, Company, AuthUser } from "@/lib/api";

interface OnboardingResponse {
  user: AuthUser;
  company: Company;
  publishable_key: string;
  secret_key_once: string;
}

function OnboardingForm() {
  const searchParams = useSearchParams();
  const initialPlan = (searchParams.get("plan") as "starter" | "growth" | "enterprise") || "starter";

  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("Technology");
  const [domain, setDomain] = useState("https://app.example.com");
  const [dpoName, setDpoName] = useState("");
  const [dpoEmail, setDpoEmail] = useState("");
  const [plan, setPlan] = useState<"starter" | "growth" | "enterprise">(initialPlan);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<OnboardingResponse | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<OnboardingResponse>("/onboarding/", {
        method: "POST",
        body: JSON.stringify({
          company_name: companyName,
          industry,
          domain,
          dpo_name: dpoName,
          dpo_email: dpoEmail,
          plan,
          admin_name: adminName,
          admin_email: adminEmail,
          password,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onboarding failed.");
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-[6px] border border-slate-200 bg-white p-8">
        <div className="flex items-center gap-3 text-teal-700">
          <CheckCircle2 className="h-6 w-6" />
          <h1 className="text-xl font-bold text-slate-900">
            Workspace Created: {result.company.name}
          </h1>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Your tenant is provisioned with starter purposes, published Notice v1, and API keys.
          Copy your secret key now — it will never be displayed again.
        </p>

        <div className="mt-6 space-y-4">
          <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold uppercase text-slate-500">Publishable Key (Browser SDK)</div>
            <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
              {result.publishable_key}
            </code>
          </div>

          <div className="rounded-[6px] border border-amber-300 bg-amber-50 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase text-amber-900">
                <KeyRound className="h-3.5 w-3.5" />
                Secret Key (Shown Once — Stored Hashed Only)
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(result.secret_key_once);
                  setCopiedSecret(true);
                  setTimeout(() => setCopiedSecret(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-[6px] border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900"
              >
                {copiedSecret ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedSecret ? "Copied" : "Copy"}
              </button>
            </div>
            <code className="mt-1.5 block break-all text-sm font-semibold text-slate-900">
              {result.secret_key_once}
            </code>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-[6px] bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Enter Company Admin Dashboard <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl rounded-[6px] border border-slate-200 bg-white p-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Tenant Onboarding</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-900">Create your ConsentBridge workspace</h1>
      <p className="mt-2 text-sm text-slate-600">
        Provisions an isolated tenant, initial Admin account, starter purposes, published Notice v1, and API keys.
      </p>

      {error && (
        <div className="mt-4 rounded-[6px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Company Name</label>
            <input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Commerce"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Industry</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            >
              <option>Technology</option>
              <option>E-commerce</option>
              <option>Healthcare</option>
              <option>Education</option>
              <option>FinTech</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Primary Website Origin</label>
            <input
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="https://acme.example"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Plan Tier (No Billing)</label>
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value as "starter" | "growth" | "enterprise")}
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="starter">Starter ($0)</option>
              <option value="growth">Growth ($149/mo recorded)</option>
              <option value="enterprise">Enterprise (Custom)</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Privacy Officer / DPO Name</label>
            <input
              required
              value={dpoName}
              onChange={(e) => setDpoName(e.target.value)}
              placeholder="Sonia Verma"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">DPO Contact Email</label>
            <input
              required
              type="email"
              value={dpoEmail}
              onChange={(e) => setDpoEmail(e.target.value)}
              placeholder="privacy@acme.example"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <hr className="border-slate-200" />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Full Name</label>
            <input
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Sonia Verma"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Sign-In Email</label>
            <input
              required
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@acme.example"
              className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Password (min 8 characters)</label>
          <input
            required
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Use a strong password"
            className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-[6px] bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {loading ? "Provisioning tenant workspace..." : "Create Tenant Workspace"}
        </button>
      </form>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <PublicShell>
      <section className="bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<div className="mx-auto max-w-2xl p-8 text-sm text-slate-500">Loading...</div>}>
          <OnboardingForm />
        </Suspense>
      </section>
    </PublicShell>
  );
}
