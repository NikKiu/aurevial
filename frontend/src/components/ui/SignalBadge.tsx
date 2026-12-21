"use client";

import type { SignalCategory } from "@/lib/types";

const SIGNAL_STYLES: Record<SignalCategory, string> = {
  "Strong Buy":
    "bg-positive-soft text-positive border-positive-border",
  Watch:
    "bg-brand-soft text-brand border-brand/30",
  Hold:
    "bg-amber-500/10 text-amber-800 border-amber-500/25 dark:text-amber-300 dark:border-amber-400/25",
  Avoid:
    "bg-negative-soft text-negative border-negative-border",
};

export function SignalBadge({
  signal,
  className = "",
}: {
  signal: SignalCategory;
  className?: string;
}) {
  const style = SIGNAL_STYLES[signal] || SIGNAL_STYLES.Hold;
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {signal}
    </span>
  );
}
