import Link from "next/link";
import { ArrowRight, Building2, GraduationCap, HeartPulse, ShoppingBag } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

const VERTICALS = [
  {
    icon: ShoppingBag,
    industry: "E-Commerce & Retail",
    demoTenant: "RetailMart (Demo data)",
    summary:
      "Separate contractual order fulfillment and tax compliance from optional personalization and promotional email campaigns.",
    purposes: [
      "Order Fulfillment & Shipping (Contract — informational)",
      "Fraud & Tax Compliance (Legal Obligation — informational)",
      "Personalized Storefront Recommendations (Consent toggle)",
      "Promotional Offers & Seasonal Emails (Consent toggle)",
    ],
    loginEmail: "admin@retailmart.demo",
  },
  {
    icon: HeartPulse,
    industry: "Healthcare & Telehealth",
    demoTenant: "MediCare Plus (Demo data)",
    summary:
      "Keep statutory clinical records clearly disclosed while capturing explicit patient consent for SMS reminders and outcomes research.",
    purposes: [
      "Clinical Care & Diagnostic Records (Legal Obligation — informational)",
      "SMS & WhatsApp Appointment Reminders (Consent toggle)",
      "Anonymized Clinical Outcomes Research (Consent toggle)",
    ],
    loginEmail: "admin@medicareplus.demo",
  },
  {
    icon: GraduationCap,
    industry: "EdTech & Learning Platforms",
    demoTenant: "EduSmart (Demo data)",
    summary:
      "Distinguish core course enrollment from optional adaptive study analytics and career event digests.",
    purposes: [
      "Course Enrollment & Certification (Contract — informational)",
      "Adaptive Study Pace Recommendations (Consent toggle)",
      "Career Events & Alumni Digest (Consent toggle)",
    ],
    loginEmail: "admin@edusmart.demo",
  },
  {
    icon: Building2,
    industry: "B2B SaaS & FinTech",
    demoTenant: "Self-Service Onboarding",
    summary:
      "Provision a new workspace in seconds with starter purposes, published Notice v1, origin-locked publishable keys, and server secret keys.",
    purposes: [
      "Core Service Delivery (Contract — informational)",
      "Product Analytics & Diagnostics (Consent toggle)",
      "Product Updates & Marketing (Consent toggle)",
    ],
    loginEmail: null,
  },
];

export default function SolutionsPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Solutions</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Purpose architectures tailored by industry
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            Explore how different sectors structure mandatory legal bases alongside optional consent
            purposes. Every seeded demo tenant is clearly marked &ldquo;Demo data&rdquo;.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          {VERTICALS.map((v) => {
            const Icon = v.icon;
            return (
              <div
                key={v.industry}
                className="flex flex-col justify-between rounded-[6px] border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[6px] bg-slate-900 text-teal-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">{v.industry}</h2>
                        <span className="text-xs font-medium text-slate-500">{v.demoTenant}</span>
                      </div>
                    </div>
                    {v.loginEmail && (
                      <span className="rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        Demo data
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-sm text-slate-600">{v.summary}</p>

                  <ul className="mt-4 space-y-2 rounded-[6px] border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                    {v.purposes.map((p) => (
                      <li key={p} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-700" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
                  {v.loginEmail ? (
                    <Link
                      href={`/login?email=${encodeURIComponent(v.loginEmail)}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
                    >
                      Inspect {v.demoTenant.split(" ")[0]} console <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
                    >
                      Create your own workspace <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </PublicShell>
  );
}
