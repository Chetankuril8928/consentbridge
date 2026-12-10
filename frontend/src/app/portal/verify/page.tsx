"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { apiFetch } from "@/lib/api";

function VerifyContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [message, setMessage] = useState("Verifying your one-time portal link...");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing.");
      return;
    }

    apiFetch("/portal/verify/", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
      .then(() => {
        setStatus("success");
        setMessage("Verified. Redirecting to your consent preferences...");
        setTimeout(() => router.push("/portal"), 900);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Invalid or expired verification link.");
      });
  }, [token, router]);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-[6px] border border-slate-200 bg-white p-6 text-center">
        {status === "success" && <CheckCircle2 className="mx-auto h-8 w-8 text-teal-700" />}
        {status === "error" && <XCircle className="mx-auto h-8 w-8 text-red-600" />}
        <h1 className="mt-3 text-lg font-bold text-slate-900">Portal Verification</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        {status === "error" && (
          <Link
            href="/portal"
            className="mt-5 inline-block rounded-[6px] bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Request a new link
          </Link>
        )}
      </div>
    </div>
  );
}

export default function PortalVerifyPage() {
  return (
    <PublicShell>
      <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Verifying...</div>}>
        <VerifyContent />
      </Suspense>
    </PublicShell>
  );
}
