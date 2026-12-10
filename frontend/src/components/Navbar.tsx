"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Menu, X } from "lucide-react";
import { useState } from "react";

const NAV_LINKS = [
  { href: "/product", label: "Product" },
  { href: "/solutions", label: "Solutions" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/developers", label: "Developers" },
  { href: "/portal", label: "Principal Portal" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4 text-teal-400" />
            </span>
            <span className="text-base font-bold tracking-tight">ConsentBridge</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-[6px] px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-slate-100 text-slate-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <Link
            href="/login"
            className="rounded-[6px] border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Sign in
          </Link>
          <Link
            href="/onboarding"
            className="rounded-[6px] bg-blue-700 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Create workspace
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-[6px] border border-slate-300 p-2 text-slate-700 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-[6px] px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2 border-t border-slate-200 pt-3">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-[6px] border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-800"
              >
                Sign in
              </Link>
              <Link
                href="/onboarding"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-[6px] bg-blue-700 px-3 py-2 text-center text-sm font-semibold text-white"
              >
                Create workspace
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
