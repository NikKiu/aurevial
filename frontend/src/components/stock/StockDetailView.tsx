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

type StockTab = "overview" | "analysts" | "news";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

export function StockDetailView({ ticker }: { ticker: string }) {
  const { locale, t } = useTranslation();
  const normalizedTicker = ticker.trim().toUpperCase();
  const [range, setRange] = useState<ChartRange>("6M");
  const [activeTab, setActiveTab] = useState<StockTab>("overview");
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
          {/* Prominent Price-Hero */}
          <section className="editorial-surface rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md bg-brand-soft px-2.5 py-0.5 font-mono text-xs font-bold text-brand">
                    {data.ticker}
                  </span>
                  <MarketStatusBadge
                    symbol={data.ticker}
                    exchange={data.exchange}
                    serverStatus={data.market_status}
                  />
                  <WatchlistButton ticker={data.ticker} />
                </div>

                <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">
                  {data.name}
                </h1>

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

              <div className="flex flex-wrap items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-3">
                <div className="text-left sm:text-right">
                  <p className="font-mono text-3xl font-bold tracking-tight text-ink tabular-nums sm:text-4xl">
                    {formatPrice(data.price, data.currency, locale)}{" "}
                    <span className="text-xs font-medium text-ink-muted">
                      {formatCurrencyCode(data.currency)}
                    </span>
                  </p>
                  <p
                    className={`mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums sm:text-sm ${
                      data.change_percent === null
                        ? "bg-elevated text-ink-muted"
                        : (data.change_percent ?? 0) >= 0
                        ? "bg-positive-soft text-positive"
                        : "bg-negative-soft text-negative"
                    }`}
                  >
                    {data.change !== null
                      ? `${data.change >= 0 ? "+" : ""}${formatPrice(data.change, data.currency, locale)} `
                      : ""}
                    ({formatPercent(data.change_percent, true, 2, locale)})
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <SignalBadge signal={data.score.signal} />
                  <ScoreBadge score={data.score.total_score} size="lg" />
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line/70 pt-5 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.marketCap}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                  {formatCompactNumber(data.metrics.market_cap, data.currency, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.peForward}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                  {formatDecimal(data.metrics.pe_ratio, 1, locale)} /{" "}
                  {formatDecimal(data.metrics.forward_pe, 1, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.week52Range}</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums sm:text-sm">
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
                  className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                    data.metrics.return_30d_percent === null
                      ? "text-ink-muted"
                      : data.metrics.return_30d_percent >= 0
                      ? "text-positive"
                      : "text-negative"
                  }`}
                >
                  {formatPercent(data.metrics.return_30d_percent, true, 2, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.distanceSma50}</p>
                <p
                  className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                    data.metrics.distance_to_sma50_percent === null
                      ? "text-ink-muted"
                      : data.metrics.distance_to_sma50_percent >= 0
                      ? "text-positive"
                      : "text-negative"
                  }`}
                >
                  {formatPercent(data.metrics.distance_to_sma50_percent, true, 2, locale)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted">{t.stock.volume}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                  {formatCompactNumber(data.metrics.volume, undefined, locale)}
                </p>
              </div>
            </div>
          </section>

          {/* Editorial Tab Strip: Overview / Analysts / News */}
          <div
            className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5"
            role="tablist"
            aria-label={t.stock.tabs.aria}
          >
            <div className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-elevated/85 p-1">
              {(
                [
                  { key: "overview", label: t.stock.tabs.overview, count: null },
                  { key: "analysts", label: t.stock.tabs.analysts, count: null },
                  { key: "news", label: t.stock.tabs.news, count: data.news.length },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    id={`stock-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold whitespace-nowrap transition ${FOCUS_RING} ${
                      active
                        ? "bg-surface text-brand shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                          active ? "bg-brand-soft text-brand" : "bg-canvas/70 text-ink-muted"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div key={activeTab} className="editorial-fade-in space-y-6">
            {activeTab === "overview" && (
              <>
                <StockPriceChart
                  history={data.history}
                  currency={data.currency}
                  range={range}
                  onRangeChange={handleRangeChange}
                  loadingRange={loadingRange}
                />
                <ScoreBreakdownCard score={data.score} stock={data} />
              </>
            )}

            {activeTab === "analysts" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <AnalystTargetsCard
                  targets={data.analyst_targets}
                  ratings={data.rating_distribution}
                  currency={data.currency}
                  currentPrice={data.price}
                />
                <ScoreBreakdownCard score={data.score} stock={data} />
              </div>
            )}

            {activeTab === "news" && (
              <NewsFeed
                title={interpolate(t.stock.newsTitle, { ticker: data.ticker })}
                items={data.news}
                emptyMessage={interpolate(t.stock.newsEmpty, { ticker: data.ticker })}
                showHubLink
              />
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
