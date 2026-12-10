"use client";

import { useState } from "react";
import { Code2, Copy, Check, Play, Terminal } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { API_BASE_URL, SDK_URL } from "@/lib/api";

const SDK_SNIPPET = `<script src="${SDK_URL}"></script>
<script>
  ConsentBridge.init({
    publishableKey: "pk_live_retailmart_demo_key_001",
    apiBaseUrl: "${API_BASE_URL}",
    externalRef: "CUST-1001",
    email: "ananya.sharma@example.demo",
    onSaved: function (result) {
      console.log("Notice version:", result.notice_version_number);
    }
  });
</script>`;

const HMAC_NODE = `import crypto from "crypto";

export function verifyConsentBridgeWebhook(secret, signatureHeader, rawBodyBuffer) {
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => kv.trim().split("="))
  );
  const signedPayload = \`\${parts.t}.\${rawBodyBuffer.toString("utf8")}\`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1 || ""));
}`;

export default function DevelopersPage() {
  const [pubKey, setPubKey] = useState("pk_live_retailmart_demo_key_001");
  const [extRef, setExtRef] = useState("CUST-1001");
  const [apiOutput, setApiOutput] = useState<string>("Click 'Fetch Widget Config' to call the live backend.");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function runWidgetConfigTest() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ key: pubKey.trim() });
      if (extRef.trim()) qs.set("external_ref", extRef.trim());
      const res = await fetch(`${API_BASE_URL}/public/widget-config/?${qs.toString()}`, {
        headers: { "X-ConsentBridge-Key": pubKey.trim() },
      });
      const json = await res.json();
      setApiOutput(JSON.stringify({ status: res.status, body: json }, null, 2));
    } catch (err) {
      setApiOutput(`Request error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  }

  function copySnippet() {
    navigator.clipboard.writeText(SDK_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <PublicShell>
      <section className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Developers</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Embeddable SDK, REST API &amp; HMAC Webhook Reference
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600">
            Integrate ConsentBridge in minutes using the zero-dependency JavaScript widget or call
            the REST API directly from your backend using hashed secret keys.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
        {/* Live Interactive API Sandbox */}
        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-blue-700" />
              <h2 className="text-lg font-bold text-slate-900">Live Widget Config Explorer</h2>
            </div>
            <span className="rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Uses live backend API ({API_BASE_URL})
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Publishable Key</label>
              <input
                type="text"
                value={pubKey}
                onChange={(e) => setPubKey(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Customer External Ref</label>
              <input
                type="text"
                value={extRef}
                onChange={(e) => setExtRef(e.target.value)}
                className="w-full rounded-[6px] border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={runWidgetConfigTest}
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <Play className="h-4 w-4" />
                {loading ? "Calling API..." : "Fetch Widget Config"}
              </button>
            </div>
          </div>

          <pre className="mt-4 max-h-72 overflow-auto rounded-[6px] bg-slate-900 p-4 text-xs text-slate-200">
            {apiOutput}
          </pre>
        </div>

        {/* SDK Embed + HMAC */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[6px] border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-bold text-slate-900">1. Browser Widget Embed</h2>
              </div>
              <button
                type="button"
                onClick={copySnippet}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Publishable keys (<code>pk_...</code>) are validated against registered origins.
              Only <code>consent</code> purposes appear as toggles.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-[6px] bg-slate-900 p-4 text-xs text-slate-200">
              {SDK_SNIPPET}
            </pre>
          </div>

          <div className="rounded-[6px] border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-slate-900">2. Verify Webhook Signatures (HMAC-SHA256)</h2>
            <p className="mt-2 text-sm text-slate-600">
              Every delivery sends <code>X-ConsentBridge-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>.
              Verify with your endpoint signing secret before processing events.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-[6px] bg-slate-900 p-4 text-xs text-slate-200">
              {HMAC_NODE}
            </pre>
          </div>
        </div>

        {/* Endpoint Table */}
        <div className="rounded-[6px] border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Core Public &amp; Server Endpoints</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Endpoint</th>
                  <th className="py-2 pr-4">Auth</th>
                  <th className="py-2">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-teal-700">GET</td>
                  <td className="py-2.5 pr-4 font-mono">/api/v1/public/widget-config/</td>
                  <td className="py-2.5 pr-4">pk_... + Origin</td>
                  <td className="py-2.5 text-slate-600">Fetch published notice, purpose snapshot &amp; principal state</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-blue-700">POST</td>
                  <td className="py-2.5 pr-4 font-mono">/api/v1/public/consents/</td>
                  <td className="py-2.5 pr-4">pk_... or sk_...</td>
                  <td className="py-2.5 text-slate-600">Record grant/refusal/withdrawal &amp; queue webhooks</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-teal-700">GET</td>
                  <td className="py-2.5 pr-4 font-mono">/api/v1/public/server/consents/</td>
                  <td className="py-2.5 pr-4">Bearer sk_...</td>
                  <td className="py-2.5 text-slate-600">Server-to-server lookup by external_ref</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
