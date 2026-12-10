import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <ShieldCheck className="h-5 w-5 text-teal-400" />
              <span className="text-base font-bold tracking-tight">ConsentBridge</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Multi-tenant consent governance, versioned privacy notices, immutable consent records,
              and signed webhook delivery infrastructure.
            </p>
            <p className="text-xs text-slate-500">
              Technical workflow software only. Organizations remain responsible for legal determinations.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="space-y-2 text-sm">
              <li><Link href="/product" className="hover:text-white">Product Overview</Link></li>
              <li><Link href="/solutions" className="hover:text-white">Industry Solutions</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link href="/security" className="hover:text-white">Security &amp; Isolation</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">Workspaces &amp; Docs</h3>
            <ul className="space-y-2 text-sm">
              <li><Link href="/developers" className="hover:text-white">Developers &amp; SDK</Link></li>
              <li><Link href="/onboarding" className="hover:text-white">Company Onboarding</Link></li>
              <li><Link href="/portal" className="hover:text-white">Data Principal Portal</Link></li>
              <li><Link href="/login" className="hover:text-white">Admin Sign-In</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">Company &amp; Legal</h3>
            <ul className="space-y-2 text-sm">
              <li><Link href="/about" className="hover:text-white">About ConsentBridge</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Notice</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} ConsentBridge. Built for verifiable consent operations.</p>
          <p>Seeded demo companies are labeled &ldquo;Demo data&rdquo; across every interface.</p>
        </div>
      </div>
    </footer>
  );
}
