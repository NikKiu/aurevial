"use client";

import { useSyncExternalStore } from "react";

import { getMarketStatusInfo } from "@/lib/marketHours";
import type { MarketStatus } from "@/lib/types";

interface MarketStatusBadgeProps {
  symbol: string;
  region?: string | null;
  exchange?: string | null;
  serverStatus?: MarketStatus | null;
  compact?: boolean;
}

const emptySubscribe = () => () => {};

export function MarketStatusBadge({
  symbol,
  region,
  exchange,
  serverStatus,
  compact = false,
}: MarketStatusBadgeProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Avoid calling new Date() during Next.js 16 prerendering; compute live time only on client.
  const info = mounted
    ? getMarketStatusInfo({ symbol, region, exchange, serverStatus })
    : {
        status: serverStatus ?? ("closed" as MarketStatus),
        label: serverStatus === "open" ? "Markt offen" : "Geschlossen",
        hoursHint: "Reguläre Börsenhandelszeiten",
      };

  const isOpen = info.status === "open";
  const showPlaceholder = !mounted && !serverStatus;

  if (showPlaceholder) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated font-medium whitespace-nowrap text-ink-muted ${
          compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-ink-muted/40" />
        <span>Handelszeit</span>
      </span>
    );
  }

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
