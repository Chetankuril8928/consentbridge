import React from "react";

export function DemoBadge({ isDemo, className = "" }: { isDemo?: boolean; className?: string }) {
  if (!isDemo) return null;
  return (
    <span
      className={`inline-flex items-center rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ${className}`}
    >
      Demo data
    </span>
  );
}
