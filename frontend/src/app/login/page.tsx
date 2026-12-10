"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { apiFetch, AuthUser } from "@/lib/api";

const DEMO_ACCOUNTS = [
  { label: "RetailMart Admin", tenant: "E-commerce • Demo data", email: "admin@retailmart.demo", role: "Admin" },
  { label: "RetailMart Compliance", tenant: "E-commerce • Demo data", email: "compliance@retailmart.demo", role: "Compliance Manager" },
  { label: "RetailMart Viewer", tenant: "E-commerce • Demo data", email: "viewer@retailmart.demo", role: "Viewer" },
  { label: "MediCare Plus Admin", tenant: "Healthcare • Demo data", email: "admin@medicareplus.demo", role: "Admin" },
  { label: "EduSmart Admin", tenant: "Education • Demo data", email: "admin@edusmart.demo", role: "Admin" },
  { label: "Platform Super Admin", tenant: "Cross-Tenant Governance", email: "superadmin@consentbridge.io", role: "Super Admin" },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  async function signInWith(targetEmail: string, targetPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/auth/login/", {
        method: "POST",
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      if (res.user.role === "super_admin") {
        router.push("/super-admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    signInWith(email, password);
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResetMessage("");
    setLoading(true);
    try {
      const res = await apiFetch<{ detail: string }>("/auth/password-reset/", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setResetMessage(res.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="lg:col-span-5">
        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldCheck className="h-5 w-5 text-blue-700" />
            <h1 className="text-xl font-bold">Console Sign-In</h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            HttpOnly session cookie authentication with CSRF protection.
          </p>

          {error && (
            <div className="mt-4 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          )}

          {resetMessage && (
            <div className="mt-4 rounded-[6px] border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800">
              {resetMessage}
            </div>
          )}

          {forgotMode ? (
            <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Account Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@retailmart.demo"
                  className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-[6px] bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {loading ? "Sending..." : "Send reset link"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError("");
                  setResetMessage("");
                }}
                className="w-full text-center text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@retailmart.demo"
                  className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError("");
                      setResetMessage("");
                    }}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-[6px] bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-600">
            Need a new workspace?{" "}
            <Link href="/onboarding" className="font-semibold text-blue-700 hover:underline">
              Onboard a company
            </Link>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-slate-700" />
              <h2 className="text-sm font-bold text-slate-900">Seeded Demo Accounts</h2>
            </div>
            <span className="rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Demo data • Password: DemoPassword!2026
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Click any seeded account below to populate credentials and test strict tenant isolation or role permissions.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("DemoPassword!2026");
                  signInWith(acc.email, "DemoPassword!2026");
                }}
                className="flex items-center justify-between rounded-[6px] border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/40"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">{acc.label}</div>
                  <div className="text-[11px] text-slate-500">{acc.tenant}</div>
                  <div className="mt-1 font-mono text-[11px] text-blue-700">{acc.email}</div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <PublicShell>
      <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading sign-in...</div>}>
        <LoginContent />
      </Suspense>
    </PublicShell>
  );
}
