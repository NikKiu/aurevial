"use client";

import type { SignalCategory } from "@/lib/types";

const SIGNAL_STYLES: Record<SignalCategory, { bg: string; text: string; border: string }> = {
  "Strong Buy": {
    bg: "bg-emerald-500/12",
    text: "text-emerald-400",
    border: "border-emerald-500/25",
  },
  Watch: {
    bg: "bg-teal-500/12",
    text: "text-teal-300",
    border: "border-teal-500/25",
  },
  Hold: {
    bg: "bg-amber-500/12",
    text: "text-amber-300",
    border: "border-amber-500/25",
  },
  Avoid: {
    bg: "bg-rose-500/12",
    text: "text-rose-400",
    border: "border-rose-500/25",
  },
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
      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border} ${className}`}
    >
      {signal}
    </span>
  );
}
