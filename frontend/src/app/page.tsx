import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Database,
  FileText,
  KeyRound,
  Layers,
  ShieldCheck,
  UserCheck,
  Webhook,
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { InteractiveLifecyclePreview } from "@/components/InteractiveLifecyclePreview";

const PILLARS = [
  {
    icon: Layers,
    title: "Purpose & Legal Basis Registry",
    body: "Define granular purposes with data categories and retention windows. Non-consent bases appear strictly as informational notices.",
  },
  {
    icon: FileText,
    title: "Immutable Notice Versioning",
    body: "Draft notices, attach active purposes, and publish. Published snapshots freeze permanently so every record ties to an exact notice version.",
  },
  {
    icon: Code2,
    title: "Zero-Framework Embeddable SDK",
    body: "Drop one lightweight Shadow DOM script onto any storefront or web app, locked to registered origins via publishable API keys.",
  },
  {
    icon: Database,
    title: "Append-Only Consent Ledger",
    body: "Current consent state lives alongside an immutable ConsentEvent and AuditLog history recording timestamp, source, and notice version.",
  },
  {
    icon: Webhook,
    title: "HMAC-Signed Webhook Delivery",
    body: "Notify downstream CRMs and marketing pipelines on grant, refusal, or withdrawal with exponential back-off retries from a DB queue.",
  },
  {
    icon: UserCheck,
    title: "Data Principal Self-Service Portal",
    body: "Individuals authenticate with one-time email verification links to review active notices and withdraw optional consents anytime.",
  },
];

export default function HomePage() {
  return (
    <PublicShell>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-[6px] border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Multi-Tenant Consent Management Infrastructure
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-tight">
              Verifiable consent capture, versioned notices, and instant revocation webhooks.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-300">
              ConsentBridge gives privacy, compliance, and engineering teams one multi-tenant control plane
              to configure processing purposes, publish immutable privacy notices, capture customer choices,
              and sync state changes reliably.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-2 rounded-[6px] bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
              >
                Create company workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-[6px] border border-slate-600 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
              >
                Explore seeded demo consoles
              </Link>
              <Link
                href="/developers"
                className="inline-flex items-center gap-2 rounded-[6px] border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white"
              >
                SDK &amp; API docs
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <InteractiveLifecyclePreview />
          </div>
        </div>
      </section>

      {/* Architecture Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            End-to-End Consent Lifecycle
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Every step from notice authoring to downstream webhook notification
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Built with strict tenant isolation in the backend, role-based access controls, and real
            verification tests rather than static mockups.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-[6px] border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-slate-200 bg-slate-50 text-blue-700">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Roles & Environments Strip */}
      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-[6px] border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                  Company Workspace
                </span>
                <KeyRound className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Company Admin Dashboard</h3>
              <p className="mt-2 text-sm text-slate-600">
                Manage purposes, publish notices, generate origin-locked keys, export CSV/PDF audit
                reports, and inspect webhook delivery retries.
              </p>
              <Link
                href="/login"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
              >
                Sign in as RetailMart, MediCare Plus, or EduSmart <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[6px] border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                  Self-Service Rights
                </span>
                <UserCheck className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Data Principal Portal</h3>
              <p className="mt-2 text-sm text-slate-600">
                Customers sign in via one-time email verification link to view active notices,
                audit their event history, and withdraw consent in one click.
              </p>
              <Link
                href="/portal"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
              >
                Open Data Principal Portal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-[6px] border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  External Widget Consumer
                </span>
                <Code2 className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">Live Demo Storefront</h3>
              <p className="mt-2 text-sm text-slate-600">
                Test the embedded JavaScript widget inside a standalone external e-commerce page
                or run live API calls in our Developer Sandbox.
              </p>
              <Link
                href="/developers"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
              >
                Launch Developer Sandbox <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
