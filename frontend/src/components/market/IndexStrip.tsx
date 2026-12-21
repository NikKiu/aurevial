"use client";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { formatIndexPoints, formatPercent, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote } from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

export function IndexStrip({
  indices,
  updatedAt,
}: {
  indices: IndexQuote[];
  updatedAt?: string;
}) {
  const { locale, t } = useTranslation();

  return (
    <section aria-label={t.market.indicesAria} className="space-y-2.5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {indices.map((idx) => {
          const isPositive = (idx.change_percent ?? 0) >= 0;
          const hasData = idx.price !== null;

          return (
            <SpotlightCard
              key={idx.symbol}
              className="flex flex-col justify-between rounded-2xl p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-semibold text-ink">{idx.name}</h2>
                    <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                      {idx.region}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">{idx.symbol}</p>
                </div>
                <Sparkline
                  values={idx.sparkline}
                  positive={isPositive}
                  filled
                  className="h-9 w-20 shrink-0"
                />
              </div>

              <div className="mt-3">
                <MarketStatusBadge
                  symbol={idx.symbol}
                  region={idx.region}
                  serverStatus={idx.market_status}
                  compact
                />
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="font-mono text-lg font-semibold tracking-tight text-ink tabular-nums">
                  {hasData ? formatIndexPoints(idx.price, locale) : "—"}
                  {hasData && (
                    <span className="ml-1 text-[10px] font-medium text-ink-muted">
                      {formatCurrencyCode(idx.currency)}
                    </span>
                  )}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    !hasData
                      ? "text-ink-muted"
                      : isPositive
                      ? "text-positive"
                      : "text-negative"
                  }`}
                >
                  {hasData ? formatPercent(idx.change_percent, true, 2, locale) : t.common.notAvailable}
                </span>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
      {updatedAt && (
        <p className="text-right font-mono text-[11px] text-ink-muted tabular-nums">
          {t.market.lastPriceUpdate}: {formatTimestamp(updatedAt, locale)}
        </p>
      )}
    </section>
  );
}
