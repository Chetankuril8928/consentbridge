import Link from "next/link";
import { AlertTriangle, CheckCircle2, KeyRound, Lock, Server, ShieldAlert } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

const CONTROLS = [
  {
    icon: Server,
    title: "Tenant Isolation Enforced in One Layer",
    body: "Every tenant-owned model carries a company foreign key. All Company Admin endpoints inherit TenantScopedMixin and TenantAPIView, filtering queries strictly by the authenticated user's company and verified by automated cross-tenant tests across every endpoint.",
  },
  {
    icon: Lock,
    title: "Session Cookies, CSRF & Argon2 Hashing",
    body: "Console sessions use server-side Django sessions in HttpOnly cookies with SameSite=Lax and CSRF token verification on state-changing requests. Passwords are hashed using Argon2 (with PBKDF2 fallback).",
  },
  {
    icon: KeyRound,
    title: "Origin-Locked Publishable & Hashed Secret Keys",
    body: "Browser widget requests use publishable keys (pk_...) verified against registered allowed_origins. Server secret keys (sk_...) are displayed once at creation and persisted solely as SHA-256 hashes.",
  },
  {
    icon: CheckCircle2,
    title: "Immutable Notices & Append-Only Audit Trails",
    body: "Once a NoticeVersion is published, its content and purpose snapshot are frozen. ConsentEvent and AuditLog tables reject updates so historical evidence remains intact.",
  },
];

export default function SecurityPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Security &amp; Architecture</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Engineered for strict tenant separation and verifiable records
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            Security controls are built directly into Django serializers, view mixins, webhook signing,
            and request throttling.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          {CONTROLS.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="rounded-[6px] border border-slate-200 bg-white p-6">
                <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-slate-900 text-teal-400">
                  <Icon className="h-4 w-4" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900">{c.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{c.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 rounded-[6px] border border-slate-200 bg-slate-900 p-6 text-white">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-2">
              <h3 className="text-base font-bold">Scope &amp; Regulatory Honesty</h3>
              <p className="text-sm leading-relaxed text-slate-300">
                ConsentBridge provides technical consent collection, notice versioning, principal
                self-service, and audit logging software. ConsentBridge does not claim government
                approval, Consent Manager registration under any statute, or guaranteed legal compliance.
                Your legal counsel remains responsible for evaluating regulatory obligations.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/developers"
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Inspect Webhook HMAC Verification
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
