"use client";

import { getMarketStatusInfo } from "@/lib/marketHours";
import type { MarketStatus } from "@/lib/types";

interface MarketStatusBadgeProps {
  symbol: string;
  region?: string | null;
  exchange?: string | null;
  serverStatus?: MarketStatus | null;
  compact?: boolean;
}

export function MarketStatusBadge({
  symbol,
  region,
  exchange,
  serverStatus,
  compact = false,
}: MarketStatusBadgeProps) {
  const info = getMarketStatusInfo({ symbol, region, exchange, serverStatus });
  const isOpen = info.status === "open";

  return (
    <span
      title={info.hoursHint}
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      } ${
        isOpen
          ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
          : "border-line bg-elevated text-ink-muted"
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          isOpen ? "bg-emerald-500" : "bg-ink-muted/70"
        }`}
      />
      <span>{info.label}</span>
    </span>
  );
}
