import Link from "next/link";
import { ArrowRight, Check, FileCheck2, GitBranch, Key, Send, Shield } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { InteractiveLifecyclePreview } from "@/components/InteractiveLifecyclePreview";

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: GitBranch,
    title: "Configure Purposes & Legal Bases",
    desc: "Define each processing activity, data categories, retention days, and legal basis (consent, contract, legal obligation, or legitimate interest).",
  },
  {
    step: "02",
    icon: FileCheck2,
    title: "Publish Versioned Notices",
    desc: "Bundle active purposes into a Privacy Notice draft and publish. Publishing freezes a purpose snapshot and archives prior versions automatically.",
  },
  {
    step: "03",
    icon: Key,
    title: "Embed with Origin-Locked Keys",
    desc: "Serve consentbridge.js using a publishable key restricted to your registered domains, or record server-side consents with a hashed secret key.",
  },
  {
    step: "04",
    icon: Send,
    title: "Notify Systems & Serve Principals",
    desc: "Dispatch HMAC-SHA256 signed webhooks with automatic retry back-off, export CSV/PDF reports, and empower individuals via magic-link portal.",
  },
];

export default function ProductPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Product</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Purpose-level consent engineering without spreadsheet workarounds
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            ConsentBridge separates current consent state from append-only audit evidence while giving
            compliance managers, developers, and data principals dedicated interfaces.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex gap-4 rounded-[6px] border border-slate-200 bg-white p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-slate-900 text-teal-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-blue-700">Stage {item.step}</div>
                    <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
                    <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-6 lg:col-span-6">
            <InteractiveLifecyclePreview />

            <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-teal-700" />
                Role-Based Access Within Every Tenant
              </div>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span><strong>Company Admin:</strong> Full tenant control including API keys, webhooks, and team roles.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span><strong>Compliance Manager:</strong> Authors purposes, publishes notice versions, and exports reports.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span><strong>Viewer:</strong> Read-only visibility across consent records, events, and audit logs.</span>
                </li>
              </ul>
              <div className="mt-5 flex gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Start Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/developers"
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Inspect APIs
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
