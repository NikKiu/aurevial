"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { fetchStockDetail } from "@/lib/api";
import {
  formatCompactNumber,
  formatDecimal,
  formatPercent,
  formatPrice,
  formatTimestamp,
} from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { ChartRange, StockDetailResponse } from "@/lib/types";
import { NewsFeed } from "@/components/market/NewsFeed";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { StockDetailSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";
import { interpolate } from "@/locales";
import { AnalystTargetsCard } from "./AnalystTargetsCard";
import { ScoreBreakdownCard } from "./ScoreBreakdownCard";
import { StockPriceChart } from "./StockPriceChart";
import { TickerSearchBar } from "./TickerSearchBar";

export function StockDetailView({ ticker }: { ticker: string }) {
  const { locale, t } = useTranslation();
  const normalizedTicker = ticker.trim().toUpperCase();
  const [range, setRange] = useState<ChartRange>("6M");
  const [data, setData] = useState<StockDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingRange, setLoadingRange] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const unknownErrorRef = useRef(t.common.unknownError);
  useEffect(() => {
    unknownErrorRef.current = t.common.unknownError;
  }, [t.common.unknownError]);

  const loadStock = useCallback(
    async (targetRange: ChartRange, isRangeSwitch = false) => {
      if (isRangeSwitch) {
        setLoadingRange(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await fetchStockDetail(normalizedTicker, targetRange);
        setData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(err instanceof Error ? err : new Error(unknownErrorRef.current));
      } finally {
        setLoading(false);
        setLoadingRange(false);
      }
    },
    [normalizedTicker]
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchStockDetail(normalizedTicker, "6M", controller.signal)
      .then((res) => {
        if (!active) return;
        setRange("6M");
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setError(err instanceof Error ? err : new Error(unknownErrorRef.current));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [normalizedTicker]);

  const handleRangeChange = (nextRange: ChartRange) => {
    if (nextRange === range) return;
    setRange(nextRange);
    void loadStock(nextRange, true);
  };

  return (
    <div className="space-y-6">
      <TickerSearchBar initialValue={normalizedTicker} compact showChips={false} />

      {loading && !data ? (
        <StockDetailSkeleton />
      ) : error && !data ? (
        <StateFeedback
          error={error}
          ticker={normalizedTicker}
          onRetry={() => void loadStock(range, false)}
        />
      ) : data ? (
        <>
          <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    {data.name}
                  </h1>
                  <span className="rounded-md bg-elevated px-2 py-0.5 font-mono text-xs font-semibold text-brand">
                    {data.ticker}
                  </span>
                  <MarketStatusBadge
                    symbol={data.ticker}
                    exchange={data.exchange}
                    serverStatus={data.market_status}
                  />
                  <WatchlistButton ticker={data.ticker} />
                </div>
                <p className="text-xs text-ink-secondary sm:text-sm">
                  {[data.exchange, data.sector, data.industry].filter(Boolean).join(" · ") ||
                    t.stock.listedSecurity}
                </p>
                <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {interpolate(t.stock.lastUpdateCurrency, {
                    time: formatTimestamp(data.updated_at, locale),
                    currency: formatCurrencyCode(data.currency),
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 sm:flex-col sm:items-end sm:gap-2">
                <div className="text-left sm:text-right">
                  <p className="font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
                    {formatPrice(data.price, data.currency, locale)}{" "}
                    <span className="text-xs font-medium text-ink-muted">
                      {formatCurrencyCode(data.currency)}
                    </span>
                  </p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-medium tabular-nums ${
                      data.change_percent === null
                        ? "text-ink-muted"
                        : (data.change_percent ?? 0) >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {data.change !== null
                      ? `${data.change >= 0 ? "+" : ""}${formatPrice(data.change, data.currency, locale)} `
                      : ""}
                    ({formatPercent(data.change_percent, true, 2, locale)})
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <SignalBadge signal={data.score.signal} />
                  <ScoreBadge score={data.score.total_score} size="md" />
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.marketCap}</p>
                <p className="mt-0.5 font-mono text-sm text-ink tabular-nums">
                  {formatCompactNumber(data.metrics.market_cap, data.currency, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.peForward}</p>
                <p className="mt-0.5 font-mono text-sm text-ink tabular-nums">
                  {formatDecimal(data.metrics.pe_ratio, 1, locale)} /{" "}
                  {formatDecimal(data.metrics.forward_pe, 1, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.week52Range}</p>
                <p className="mt-0.5 font-mono text-xs text-ink tabular-nums sm:text-sm">
                  {data.metrics.fifty_two_week_low !== null &&
                  data.metrics.fifty_two_week_high !== null
                    ? `${formatDecimal(data.metrics.fifty_two_week_low, 1, locale)} – ${formatDecimal(
                        data.metrics.fifty_two_week_high,
                        1,
                        locale
                      )}`
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.return30d}</p>
                <p
                  className={`mt-0.5 font-mono text-sm tabular-nums ${
                    data.metrics.return_30d_percent === null
                      ? "text-ink-muted"
                      : data.metrics.return_30d_percent >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {formatPercent(data.metrics.return_30d_percent, true, 2, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.distanceSma50}</p>
                <p
                  className={`mt-0.5 font-mono text-sm tabular-nums ${
                    data.metrics.distance_to_sma50_percent === null
                      ? "text-ink-muted"
                      : data.metrics.distance_to_sma50_percent >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {formatPercent(data.metrics.distance_to_sma50_percent, true, 2, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.volume}</p>
                <p className="mt-0.5 font-mono text-sm text-ink tabular-nums">
                  {formatCompactNumber(data.metrics.volume, undefined, locale)}
                </p>
              </div>
            </div>
          </section>

          <StockPriceChart
            history={data.history}
            currency={data.currency}
            range={range}
            onRangeChange={handleRangeChange}
            loadingRange={loadingRange}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <AnalystTargetsCard
              targets={data.analyst_targets}
              ratings={data.rating_distribution}
              currency={data.currency}
              currentPrice={data.price}
            />
            <ScoreBreakdownCard score={data.score} stock={data} />
          </div>

          <NewsFeed
            title={interpolate(t.stock.newsTitle, { ticker: data.ticker })}
            items={data.news}
            emptyMessage={interpolate(t.stock.newsEmpty, { ticker: data.ticker })}
            showHubLink
          />
        </>
      ) : null}
    </div>
  );
}
