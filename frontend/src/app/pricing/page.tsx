import Link from "next/link";
import { Check, Info } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    price: "$0",
    cadence: "Evaluation & small apps",
    description: "Everything required to model purposes, publish notices, and embed the consent widget.",
    features: [
      "1 tenant workspace & up to 5 team members",
      "Unlimited purposes & versioned notices",
      "Origin-locked publishable keys & hashed secret keys",
      "Data Principal self-service portal",
      "CSV & PDF compliance exports",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    price: "$149",
    cadence: "per month (plan recorded, no billing in demo)",
    highlighted: true,
    description: "Built for scaling product teams syncing consent state across downstream CRMs.",
    features: [
      "Everything in Starter",
      "Multiple webhook endpoints with HMAC-SHA256 signing",
      "Automated exponential back-off webhook retry queue",
      "Role-based access (Admin, Compliance Manager, Viewer)",
      "Full append-only ConsentEvent & AuditLog trail",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Custom",
    cadence: "Dedicated governance",
    description: "For multi-brand organizations requiring Super Admin oversight and isolated deployments.",
    features: [
      "Everything in Growth",
      "Dedicated PostgreSQL deployment behind HTTPS",
      "Custom retention & archival workflows",
      "Multi-environment API key policies",
      "Architecture onboarding review",
    ],
  },
];

export default function PricingPage() {
  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Pricing</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Predictable plans without per-click surprises
          </h1>
          <div className="mt-4 inline-flex items-center gap-2 rounded-[6px] border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-900">
            <Info className="h-4 w-4 shrink-0 text-blue-700" />
            Plan selection is recorded on your tenant workspace during onboarding. No payment gateway or card collection is active in this build.
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-[6px] border p-6 ${
                plan.highlighted
                  ? "border-blue-700 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-900"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">{plan.name}</h2>
                  {plan.highlighted && (
                    <span className="rounded-[6px] bg-teal-600 px-2 py-0.5 text-xs font-semibold text-white">
                      Recommended
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-bold">{plan.price}</span>
                  <span className={`text-xs ${plan.highlighted ? "text-slate-300" : "text-slate-500"}`}>
                    {plan.cadence}
                  </span>
                </div>
                <p className={`mt-3 text-sm ${plan.highlighted ? "text-slate-300" : "text-slate-600"}`}>
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          plan.highlighted ? "text-teal-400" : "text-blue-700"
                        }`}
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/onboarding?plan=${plan.id}`}
                className={`mt-8 block rounded-[6px] px-4 py-2.5 text-center text-sm font-semibold ${
                  plan.highlighted
                    ? "bg-blue-700 text-white hover:bg-blue-600"
                    : "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                }`}
              >
                Select {plan.name}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
