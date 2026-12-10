import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">About</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Privacy infrastructure built like dependable engineering software
          </h1>
          <p className="mt-4 text-base text-slate-600">
            ConsentBridge focuses on clarity, auditability, and verifiable multi-tenant isolation rather
            than vague compliance badges.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Architectural Decisions</h2>
          <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600">
            <p>
              <strong>Shared-database tenant isolation with automated proof:</strong> Every tenant row
              carries an explicit company foreign key enforced through one base queryset mixin and one
              base API view, paired with automated cross-tenant tests covering every endpoint.
            </p>
            <p>
              <strong>Distinguishing consent from non-consent bases:</strong> Only purposes relying on
              explicit consent are presented as choice toggles. Contractual and statutory disclosures
              are rendered transparently as informational notices so dark patterns cannot creep in.
            </p>
            <p>
              <strong>Database-backed webhook reliability:</strong> Outbound notifications use
              HMAC-SHA256 signatures and an auditable retry queue in PostgreSQL rather than opaque
              fire-and-forget calls.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-2 rounded-[6px] bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Create a tenant workspace <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/contact"
            className="rounded-[6px] border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Contact the team
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
