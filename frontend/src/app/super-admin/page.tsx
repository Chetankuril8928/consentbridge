"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Building2, LogOut, ShieldCheck, Users } from "lucide-react";
import { apiFetch, AuthUser, Company } from "@/lib/api";
import { DemoBadge } from "@/components/DemoBadge";

interface SuperAdminOverview {
  metrics: {
    total_companies: number;
    demo_companies: number;
    live_companies: number;
    total_users: number;
    total_principals: number;
    total_consent_records: number;
    total_consent_events: number;
    webhooks_delivered: number;
    webhooks_retrying: number;
    webhooks_failed: number;
  };
  recent_audit_logs: Array<{
    id: string;
    company_name: string;
    company_is_demo: boolean;
    actor_label: string;
    action: string;
    target_type: string;
    created_at: string;
  }>;
}

export default function SuperAdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true);
    setError("");
    try {
      const me = await apiFetch<{ user: AuthUser }>("/auth/me/");
      if (me.user.role !== "super_admin") {
        router.push("/dashboard");
        return;
      }
      setUser(me.user);
      const [ov, comp] = await Promise.all([
        apiFetch<SuperAdminOverview>("/super-admin/overview/"),
        apiFetch<{ results: Company[] }>("/super-admin/companies/"),
      ]);
      setOverview(ov);
      setCompanies(comp.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication required.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateCompany(id: string, patch: { plan?: string; status?: string }) {
    try {
      await apiFetch(`/super-admin/companies/${id}/`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update company.");
    }
  }

  async function handleLogout() {
    await apiFetch("/auth/logout/", { method: "POST" }).catch(() => null);
    router.push("/login");
  }

  if (loading) {
    return <div className="p-10 text-sm text-slate-600">Loading Super Admin console...</div>;
  }

  if (error && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-[6px] bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Go to Sign-In
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-teal-400" />
            <span className="font-bold">ConsentBridge</span>
            <span className="rounded-[6px] border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs font-semibold text-teal-300">
              Super Admin Console
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden text-slate-300 sm:inline">{user?.email}</span>
            <Link href="/" className="rounded-[6px] border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800">
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="rounded-[6px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {overview && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[6px] border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>TENANTS</span>
                <Building2 className="h-4 w-4 text-blue-700" />
              </div>
              <div className="mt-2 text-2xl font-bold">{overview.metrics.total_companies}</div>
              <div className="mt-1 text-xs text-slate-500">
                {overview.metrics.demo_companies} demo / {overview.metrics.live_companies} live
              </div>
            </div>
            <div className="rounded-[6px] border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>DATA PRINCIPALS</span>
                <Users className="h-4 w-4 text-teal-700" />
              </div>
              <div className="mt-2 text-2xl font-bold">{overview.metrics.total_principals}</div>
              <div className="mt-1 text-xs text-slate-500">
                {overview.metrics.total_users} tenant staff accounts
              </div>
            </div>
            <div className="rounded-[6px] border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>CONSENT EVENTS</span>
                <Activity className="h-4 w-4 text-blue-700" />
              </div>
              <div className="mt-2 text-2xl font-bold">{overview.metrics.total_consent_events}</div>
              <div className="mt-1 text-xs text-slate-500">
                {overview.metrics.total_consent_records} active consent records
              </div>
            </div>
            <div className="rounded-[6px] border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>WEBHOOK HEALTH</span>
                <Activity className="h-4 w-4 text-teal-700" />
              </div>
              <div className="mt-2 text-2xl font-bold">{overview.metrics.webhooks_delivered}</div>
              <div className="mt-1 text-xs text-slate-500">
                {overview.metrics.webhooks_retrying} retrying / {overview.metrics.webhooks_failed} failed
              </div>
            </div>
          </div>
        )}

        {/* Tenant Registry */}
        <section className="rounded-[6px] border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Tenant Organizations</h2>
          <p className="mt-1 text-xs text-slate-500">
            Manage plan tiers and account status across tenants. Demo organizations remain clearly marked.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Organization</th>
                  <th className="py-2 pr-4">Industry</th>
                  <th className="py-2 pr-4">Principals / Events</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        <span>{c.name}</span>
                        <DemoBadge isDemo={c.is_demo} />
                      </div>
                      <div className="text-xs text-slate-500">{c.dpo_email || c.slug}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{c.industry}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {c.stats?.principals_count ?? 0} principals / {c.stats?.consent_events_count ?? 0} events
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={c.plan}
                        onChange={(e) => updateCompany(c.id, { plan: e.target.value })}
                        className="rounded-[6px] border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="starter">Starter</option>
                        <option value="growth">Growth</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={c.status}
                        onChange={(e) => updateCompany(c.id, { status: e.target.value })}
                        className="rounded-[6px] border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Platform Audit Log */}
        {overview && (
          <section className="rounded-[6px] border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">Recent Platform Audit Trail</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 uppercase text-slate-500">
                    <th className="py-2 pr-4">Timestamp</th>
                    <th className="py-2 pr-4">Tenant</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.recent_audit_logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="font-medium text-slate-800">{log.company_name}</span>{" "}
                        <DemoBadge isDemo={log.company_is_demo} />
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-700">{log.actor_label}</td>
                      <td className="py-2.5 pr-4 font-semibold text-blue-700">{log.action}</td>
                      <td className="py-2.5 text-slate-600">{log.target_type}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
