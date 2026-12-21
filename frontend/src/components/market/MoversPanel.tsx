"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { formatPercent, formatPrice } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { MoverItem } from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";

function MoverList({
  title,
  items,
  positive,
}: {
  title: string;
  items: MoverItem[];
  positive: boolean;
}) {
  const { locale, t } = useTranslation();

  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
        {positive ? (
          <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
        )}
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-xs text-ink-muted">{t.market.noMoversData}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => {
            const isGain = item.change_percent >= 0;
            return (
              <li key={item.ticker} className="flex items-center gap-2 py-1.5">
                <Link
                  href={`/stock/${encodeURIComponent(item.ticker)}`}
                  className="-mx-1.5 flex min-w-0 flex-1 items-center justify-between gap-2.5 rounded-lg px-1.5 py-1.5 transition hover:bg-elevated"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-mono text-sm font-semibold text-ink">{item.ticker}</p>
                      <MarketStatusBadge
                        symbol={item.ticker}
                        serverStatus={item.market_status}
                        compact
                      />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">{item.name}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm text-ink">
                      {formatPrice(item.price, item.currency, locale)}{" "}
                      <span className="text-[10px] text-ink-muted">
                        {formatCurrencyCode(item.currency)}
                      </span>
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        isGain
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatPercent(item.change_percent, true, 2, locale)}
                    </p>
                  </div>
                </Link>
                <WatchlistButton ticker={item.ticker} compact />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function MoversPanel({
  gainers,
  losers,
}: {
  gainers: MoverItem[];
  losers: MoverItem[];
}) {
  const { t } = useTranslation();

  return (
    <section aria-label={t.market.moversAria} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
      <MoverList title={t.market.topGainers} items={gainers} positive />
      <MoverList title={t.market.topLosers} items={losers} positive={false} />
    </section>
  );
}
