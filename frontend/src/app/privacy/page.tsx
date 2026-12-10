import { PublicShell } from "@/components/PublicShell";

export default function PrivacyPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-3xl space-y-6 px-4 py-14 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Legal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            ConsentBridge Privacy Notice
          </h1>
          <p className="mt-2 text-sm text-slate-500">Effective Date: December 8, 2026</p>
        </div>

        <div className="space-y-5 rounded-[6px] border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <div>
            <h2 className="font-bold text-slate-900">1. Platform Operator &amp; Tenant Separation</h2>
            <p className="mt-1">
              ConsentBridge operates as a multi-tenant software platform. When an organization creates
              a tenant workspace, that organization acts as the Data Fiduciary / Controller for its
              own end-user consent records, isolated in tenant-scoped tables.
            </p>
          </div>
          <div>
            <h2 className="font-bold text-slate-900">2. Categories of Data Processed</h2>
            <p className="mt-1">
              For workspace administrators: name, work email, role, and session cookies. For Data
              Principals interacting with a tenant&apos;s widget or portal: external customer reference,
              email address, consent choices, notice version, timestamp, and request IP/user-agent.
            </p>
          </div>
          <div>
            <h2 className="font-bold text-slate-900">3. Security &amp; Retention</h2>
            <p className="mt-1">
              Passwords are salted and hashed with Argon2 where available; secret API keys are stored
              solely as SHA-256 hashes; consent events and audit logs are append-only for verifiable
              recordkeeping.
            </p>
          </div>
          <div>
            <h2 className="font-bold text-slate-900">4. Demo Environments</h2>
            <p className="mt-1">
              Seeded tenants (RetailMart, MediCare Plus, and EduSmart) contain synthetic records labeled
              &ldquo;Demo data&rdquo; solely for product evaluation.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
