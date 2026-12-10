"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileCheck2,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";
import { apiFetch, AuthUser, NoticeVersion, Purpose } from "@/lib/api";
import { DemoBadge } from "@/components/DemoBadge";
import { OverviewTab, DashboardSummaryData } from "@/components/dashboard/OverviewTab";
import { PurposesTab } from "@/components/dashboard/PurposesTab";
import { NoticesTab } from "@/components/dashboard/NoticesTab";
import { ConsentsTab, ConsentEventItem, ConsentRecordItem } from "@/components/dashboard/ConsentsTab";
import { ApiKeysTab, ApiKeyItem } from "@/components/dashboard/ApiKeysTab";
import { WebhooksTab, WebhookDeliveryItem, WebhookEndpointItem } from "@/components/dashboard/WebhooksTab";
import { TeamAndAuditTab, AuditLogItem } from "@/components/dashboard/TeamAndAuditTab";

type TabId = "overview" | "purposes" | "notices" | "consents" | "keys" | "webhooks" | "team";

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "purposes", label: "Purposes", icon: Layers },
  { id: "notices", label: "Notices", icon: FileCheck2 },
  { id: "consents", label: "Consents & Ledger", icon: ListChecks },
  { id: "keys", label: "API Keys", icon: KeyRound },
  { id: "webhooks", label: "Webhooks", icon: Webhook },
  { id: "team", label: "Team & Audit", icon: Users },
];

export default function DashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [summary, setSummary] = useState<DashboardSummaryData | null>(null);
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [notices, setNotices] = useState<NoticeVersion[]>([]);
  const [records, setRecords] = useState<ConsentRecordItem[]>([]);
  const [events, setEvents] = useState<ConsentEventItem[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [endpoints, setEndpoints] = useState<WebhookEndpointItem[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryItem[]>([]);
  const [team, setTeam] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setError("");
    try {
      const me = await apiFetch<{ user: AuthUser }>("/auth/me/");
      if (me.user.role === "super_admin") {
        router.push("/super-admin");
        return;
      }
      setUser(me.user);

      const [sumRes, pRes, nRes, rRes, eRes, kRes, wRes, dRes, tRes, aRes] = await Promise.all([
        apiFetch<DashboardSummaryData>("/dashboard/summary/"),
        apiFetch<{ results: Purpose[] }>("/purposes/"),
        apiFetch<{ results: NoticeVersion[] }>("/notices/"),
        apiFetch<{ results: ConsentRecordItem[] }>("/consents/"),
        apiFetch<{ results: ConsentEventItem[] }>("/consent-events/"),
        apiFetch<{ results: ApiKeyItem[] }>("/api-keys/"),
        apiFetch<{ results: WebhookEndpointItem[] }>("/webhooks/"),
        apiFetch<{ results: WebhookDeliveryItem[] }>("/webhook-deliveries/"),
        apiFetch<{ results: AuthUser[] }>("/team/"),
        apiFetch<{ results: AuditLogItem[] }>("/audit-logs/"),
      ]);

      setSummary(sumRes);
      setPurposes(pRes.results || []);
      setNotices(nRes.results || []);
      setRecords(rRes.results || []);
      setEvents(eRes.results || []);
      setApiKeys(kRes.results || []);
      setEndpoints(wRes.results || []);
      setDeliveries(dRes.results || []);
      setTeam(tRes.results || []);
      setAuditLogs(aRes.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please sign in to access your dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    await apiFetch("/auth/logout/", { method: "POST" }).catch(() => null);
    router.push("/login");
  }

  if (loading) {
    return <div className="p-10 text-sm text-slate-600">Loading tenant workspace...</div>;
  }

  if (error || !user || !user.company || !summary) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <p className="text-sm text-red-700">{error || "Authentication required."}</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-[6px] bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const canCompliance = user.role === "admin" || user.role === "compliance_manager";
  const canAdmin = user.role === "admin";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-teal-400" />
            <span className="font-bold">ConsentBridge</span>
            <span className="text-slate-600">/</span>
            <span className="text-sm font-semibold text-slate-100">{user.company.name}</span>
            <DemoBadge isDemo={user.company.is_demo} />
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden text-slate-300 md:inline">
              {user.email} ({user.role.replace("_", " ")})
            </span>
            <Link
              href="/developers"
              className="rounded-[6px] border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              SDK Docs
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

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="lg:col-span-3">
          <nav className="space-y-1 rounded-[6px] border border-slate-200 bg-white p-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-teal-400" : "text-slate-500"}`} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="lg:col-span-9">
          {activeTab === "overview" && <OverviewTab summary={summary} />}
          {activeTab === "purposes" && (
            <PurposesTab purposes={purposes} canEdit={canCompliance} onReload={loadDashboard} />
          )}
          {activeTab === "notices" && (
            <NoticesTab
              notices={notices}
              purposes={purposes}
              canEdit={canCompliance}
              onReload={loadDashboard}
            />
          )}
          {activeTab === "consents" && <ConsentsTab records={records} events={events} />}
          {activeTab === "keys" && (
            <ApiKeysTab apiKeys={apiKeys} canAdmin={canAdmin} onReload={loadDashboard} />
          )}
          {activeTab === "webhooks" && (
            <WebhooksTab
              endpoints={endpoints}
              deliveries={deliveries}
              canAdmin={canAdmin}
              canCompliance={canCompliance}
              onReload={loadDashboard}
            />
          )}
          {activeTab === "team" && (
            <TeamAndAuditTab
              company={user.company}
              team={team}
              auditLogs={auditLogs}
              canAdmin={canAdmin}
              onReload={loadDashboard}
            />
          )}
        </section>
      </div>
    </div>
  );
}
