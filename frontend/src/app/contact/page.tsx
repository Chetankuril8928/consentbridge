"use client";

import { useState } from "react";
import { CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { apiFetch } from "@/lib/api";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [topic, setTopic] = useState("Product Walkthrough");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await apiFetch<{ id: string }>("/public/contact/", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          organization: company,
          topic,
          message,
        }),
      });
      setSubmittedId(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit inquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Contact</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Speak with the ConsentBridge engineering team
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-600">
            Questions about self-hosting behind HTTPS, custom webhook schemas, or enterprise tenant isolation.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="lg:col-span-7">
          <div className="rounded-[6px] border border-slate-200 bg-white p-6">
            {submittedId ? (
              <div className="space-y-3 py-6">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] bg-teal-50 text-teal-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Inquiry Received</h2>
                <p className="text-sm text-slate-600">
                  Thank you, {name}. Your inquiry has been recorded (reference{" "}
                  <code>{submittedId}</code>). You can also email{" "}
                  <code>hello@consentbridge.local</code> or launch a live workspace
                  immediately from Onboarding.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedId(null);
                    setMessage("");
                  }}
                  className="rounded-[6px] border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                      placeholder="Aarav Nair"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Work Email</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                      placeholder="aarav@company.com"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Organization</label>
                    <input
                      required
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                      placeholder="Acme Retail Pvt Ltd"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Topic</label>
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option>Product Walkthrough</option>
                      <option>SDK &amp; Webhook Integration</option>
                      <option>Deployment &amp; Security</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Message</label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Share your architecture or integration questions..."
                  />
                </div>

                {error ? (
                  <p className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[6px] bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Inquiry"}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Mail className="h-4 w-4 text-blue-700" />
              Direct Channels
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Privacy &amp; DPO</dt>
                <dd className="text-slate-800">privacy@consentbridge.local</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">Security Disclosures</dt>
                <dd className="text-slate-800">security@consentbridge.local</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[6px] border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              Mail Catcher in Local Dev
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              When running via Docker Compose, verification emails for Data Principal portal sign-ins
              are captured by Mailpit at <code>http://localhost:8025</code>.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
