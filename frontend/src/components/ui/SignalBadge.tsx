"use client";

import type { SignalCategory } from "@/lib/types";

const SIGNAL_STYLES: Record<SignalCategory, string> = {
  "Strong Buy":
    "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400 dark:border-emerald-400/25",
  Watch:
    "bg-teal-500/10 text-teal-700 border-teal-500/25 dark:text-teal-300 dark:border-teal-400/25",
  Hold:
    "bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-300 dark:border-amber-400/25",
  Avoid:
    "bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-400 dark:border-rose-400/25",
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
