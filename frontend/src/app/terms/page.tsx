import { PublicShell } from "@/components/PublicShell";

export default function TermsPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-3xl space-y-6 px-4 py-14 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Legal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            ConsentBridge Terms of Service
          </h1>
          <p className="mt-2 text-sm text-slate-500">Effective Date: December 8, 2026</p>
        </div>

        <div className="space-y-5 rounded-[6px] border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700">
          <div>
            <h2 className="font-bold text-slate-900">1. Scope of Software</h2>
            <p className="mt-1">
              ConsentBridge provides software tools for managing processing purposes, versioned notices,
              consent state records, Data Principal portals, and outbound webhooks.
            </p>
          </div>
          <div>
            <h2 className="font-bold text-slate-900">2. No Legal Advice or Regulatory Certification</h2>
            <p className="mt-1">
              ConsentBridge is not a law firm, does not provide legal advice, and does not represent
              government approval, Consent Manager registration, or guaranteed compliance with any
              privacy law including the Digital Personal Data Protection Act. Customers remain solely
              responsible for legal interpretation and compliance configuration.
            </p>
          </div>
          <div>
            <h2 className="font-bold text-slate-900">3. Plan Selection &amp; Demonstration Build</h2>
            <p className="mt-1">
              Selecting a plan during onboarding records the plan tier on your tenant workspace. No
              payment card collection or automated billing is performed in this build.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
