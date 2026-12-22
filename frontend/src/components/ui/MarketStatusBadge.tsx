"use client";

import { useSyncExternalStore } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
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
  const { locale, t } = useTranslation();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Avoid calling new Date() during Next.js 16 prerendering; compute live time only on client.
  const info = mounted
    ? getMarketStatusInfo({ symbol, region, exchange, serverStatus, locale })
    : {
        status: serverStatus ?? ("closed" as MarketStatus),
        label: serverStatus === "open" ? t.marketStatus.open : t.marketStatus.closed,
        hoursHint: t.marketStatus.defaultHoursHint,
      };

  const isOpen = info.status === "open";
  const showPlaceholder = !mounted && !serverStatus;

  if (showPlaceholder) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center gap-1.5 rounded-full border border-line-strong/80 bg-elevated text-xs font-medium whitespace-nowrap text-ink-secondary ${
          compact ? "px-2 py-0.5" : "px-2.5 py-0.5"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-ink-muted/60" />
        <span>{t.marketStatus.tradingHoursPlaceholder}</span>
      </span>
    );
  }

  return (
    <span
      title={info.hoursHint}
      className={`inline-flex items-center gap-1.5 rounded-full border text-xs font-medium whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${
        compact ? "px-2 py-0.5" : "px-2.5 py-0.5"
      } ${
        isOpen
          ? "border-positive-border bg-positive-soft text-positive"
          : "border-line-strong/80 bg-elevated text-ink-secondary"
      }`}
    >
      {isOpen ? (
        <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-55 motion-reduce:hidden" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-positive" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-ink-muted"
        />
      )}
      <span>{info.label}</span>
    </span>
  );
}
