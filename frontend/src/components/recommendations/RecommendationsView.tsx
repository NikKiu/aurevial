"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronRight, Info, RefreshCw, X } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { ApiError, fetchRecommendations } from "@/lib/api";
import { formatPercent, formatPrice, formatTimestamp } from "@/lib/format";
import { formatRecommendationReason } from "@/lib/localizedContent";
import { formatCurrencyCode } from "@/lib/marketHours";
import type {
  RecommendationItem,
  RecommendationsResponse,
  SignalCategory,
} from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { RecommendationsSkeleton } from "@/components/ui/Skeletons";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { interpolate } from "@/locales";

type FilterKey = "ALL" | "WATCHLIST" | SignalCategory;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

export function RecommendationsView() {
  const { locale, t } = useTranslation();
  const { tickers: watchedTickers, isWatched } = useWatchlist();
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>("ALL");
  const [data, setData] = useState<RecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [previewItem, setPreviewItem] = useState<RecommendationItem | null>(
    null,
  );

  useEffect(() => {
    if (!previewItem) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewItem]);

  const filterOptions: { key: FilterKey; label: string; id: string }[] = [
    { key: "ALL", label: t.recommendations.filterAll, id: "filter-all" },
    {
      key: "WATCHLIST",
      label: t.recommendations.filterWatchlist,
      id: "filter-watchlist",
    },
    { key: "Strong Buy", label: t.signals.strongBuy, id: "filter-strong-buy" },
    { key: "Watch", label: t.signals.watch, id: "filter-watch" },
    { key: "Hold", label: t.signals.hold, id: "filter-hold" },
    { key: "Avoid", label: t.signals.avoid, id: "filter-avoid" },
  ];

  const apiSignalFor = (filter: FilterKey): SignalCategory | undefined =>
    filter === "ALL" || filter === "WATCHLIST" ? undefined : filter;

  const loadData = useCallback(async (filter: FilterKey, isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await fetchRecommendations(apiSignalFor(filter));
      setData(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof Error ? err : new ApiError("server_error", "unknown"),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const signalParam =
      selectedFilter === "ALL" || selectedFilter === "WATCHLIST"
        ? undefined
        : selectedFilter;

    fetchRecommendations(signalParam, controller.signal)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (
          !active ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setError(
          err instanceof Error ? err : new ApiError("server_error", "unknown"),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedFilter]);

  const handleSelectFilter = (nextFilter: FilterKey) => {
    if (nextFilter === selectedFilter) return;
    if (nextFilter !== "WATCHLIST") {
      setLoading(true);
    }
    setError(null);
    setSelectedFilter(nextFilter);
  };

  const visibleItems = data
    ? selectedFilter === "WATCHLIST"
      ? data.items.filter((item) => isWatched(item.ticker))
      : data.items
    : [];

  const watchlistInRecsCount = data
    ? data.items.filter((item) => isWatched(item.ticker)).length
    : watchedTickers.length;

  const countFor = (key: FilterKey) => {
    if (!data) return null;
    if (key === "ALL") return data.total_count;
    if (key === "WATCHLIST") return watchlistInRecsCount;
    return data.counts_by_signal[key] ?? 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.recommendations.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {t.recommendations.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {t.common.updatedAt}: {formatTimestamp(data.updated_at, locale)}
            </span>
          )}
          <button
            id="refresh-recommendations"
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadData(selectedFilter, true)}
            className="editorial-surface inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-elevated disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {/* Single-line horizontally scrollable filter segment bar */}
      <div
        className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5"
        role="group"
        aria-label={t.recommendations.filterAria}
      >
        <div className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-elevated/85 p-1">
          {filterOptions.map((option) => {
            const active = selectedFilter === option.key;
            const count = countFor(option.key);
            return (
              <button
                key={option.key}
                id={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectFilter(option.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${FOCUS_RING} ${
                  active
                    ? "bg-surface text-brand shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                <span>{option.label}</span>
                {count !== null && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                      active
                        ? "bg-brand-soft text-brand"
                        : "bg-canvas/70 text-ink-muted"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selectedFilter === "WATCHLIST" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-elevated/80 px-4 py-2.5 text-xs text-ink-secondary">
          <span>{t.recommendations.watchlistBanner}</span>
          <Link
            href="/watchlist"
            className="font-semibold text-brand hover:underline"
          >
            {t.recommendations.toFullWatchlist}
          </Link>
        </div>
      )}

      {loading && !data ? (
        <RecommendationsSkeleton />
      ) : error && !data ? (
        <StateFeedback
          error={error}
          onRetry={() => void loadData(selectedFilter, false)}
        />
      ) : data ? (
        visibleItems.length === 0 ? (
          <div className="editorial-surface rounded-2xl p-8 text-center">
            <p className="text-sm text-ink-secondary">
              {selectedFilter === "WATCHLIST"
                ? t.recommendations.emptyWatchlist
                : interpolate(t.recommendations.emptySignal, {
                    filter: selectedFilter,
                  })}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleSelectFilter("ALL")}
                className="rounded-lg bg-elevated px-4 py-2 text-xs font-semibold text-ink transition hover:bg-brand-soft hover:text-brand"
              >
                {t.recommendations.showAll}
              </button>
              {selectedFilter === "WATCHLIST" && (
                <Link
                  href="/watchlist"
                  className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-brand-ink transition hover:bg-brand-hover"
                >
                  {t.recommendations.openWatchlist}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div
            key={selectedFilter}
            className={`editorial-fade-in ${
              loading ? "opacity-70 transition-opacity" : "transition-opacity"
            }`}
          >
            {/* Desktop table */}
            <div className="editorial-surface hidden overflow-hidden rounded-2xl md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line/70 bg-elevated/55 text-xs font-medium uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th
                        className="px-4 py-3.5 text-center"
                        aria-label={t.recommendations.colWatch}
                      >
                        ★
                      </th>
                      <th className="px-4 py-3.5">
                        {t.recommendations.colStock}
                      </th>
                      <th className="px-4 py-3.5 text-right">
                        {t.recommendations.colPrice}
                      </th>
                      <th className="px-4 py-3.5 text-center">
                        {t.recommendations.colScore}
                      </th>
                      <th className="px-4 py-3.5">
                        {t.recommendations.colSignal}
                      </th>
                      <th className="px-4 py-3.5 text-right">
                        {t.recommendations.colUpside}
                      </th>
                      <th className="px-4 py-3.5 text-right">
                        {t.recommendations.colMomentum}
                      </th>
                      <th className="px-5 py-3.5">
                        {t.recommendations.colReason}
                      </th>
                      <th className="w-10 pr-3" aria-hidden="true" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {visibleItems.map((item) => {
                      const upsidePos = (item.analyst_upside_percent ?? 0) >= 0;
                      const momPos = (item.return_30d_percent ?? 0) >= 0;
                      const dayPos = (item.change_percent ?? 0) >= 0;

                      return (
                        <tr
                          key={item.ticker}
                          role="button"
                          tabIndex={0}
                          aria-label={interpolate(
                            t.recommendations.quickPreview.openAria,
                            {
                              ticker: item.ticker,
                            },
                          )}
                          onClick={() => setPreviewItem(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setPreviewItem(item);
                            }
                          }}
                          className="group cursor-pointer transition-colors duration-200 hover:bg-[#B8923A]/[0.065] focus-visible:bg-[#B8923A]/[0.08] focus-visible:outline-none dark:hover:bg-[#E5C76B]/[0.06] dark:focus-visible:bg-[#E5C76B]/[0.08]"
                        >
                          <td
                            className="px-4 py-4 text-center align-middle"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <WatchlistButton ticker={item.ticker} compact />
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <Link
                              href={`/stock/${encodeURIComponent(item.ticker)}`}
                              onClick={(e) => e.stopPropagation()}
                              className="block space-y-1"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-mono text-sm font-semibold text-ink transition group-hover:text-brand">
                                  {item.ticker}
                                </p>
                                <MarketStatusBadge
                                  symbol={item.ticker}
                                  serverStatus={item.market_status}
                                  compact
                                />
                              </div>
                              <p className="max-w-[190px] truncate text-xs text-ink-muted">
                                {item.name}
                              </p>
                            </Link>
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-mono tabular-nums">
                            <p className="text-sm text-ink whitespace-nowrap">
                              {formatPrice(item.price, item.currency, locale)}{" "}
                              <span className="text-[10px] text-ink-muted">
                                {formatCurrencyCode(item.currency)}
                              </span>
                            </p>
                            <p
                              className={`text-xs font-medium ${
                                item.change_percent === null
                                  ? "text-ink-muted"
                                  : dayPos
                                    ? "text-positive"
                                    : "text-negative"
                              }`}
                            >
                              {formatPercent(
                                item.change_percent,
                                true,
                                2,
                                locale,
                              )}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <div className="flex justify-center">
                              <ScoreBadge score={item.score} variant="bar" />
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <SignalBadge signal={item.signal} />
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-mono tabular-nums">
                            {item.analyst_upside_percent !== null ? (
                              <span
                                className={
                                  upsidePos ? "text-positive" : "text-negative"
                                }
                              >
                                {formatPercent(
                                  item.analyst_upside_percent,
                                  true,
                                  2,
                                  locale,
                                )}
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-mono tabular-nums">
                            {item.return_30d_percent !== null ? (
                              <span
                                className={
                                  momPos ? "text-positive" : "text-negative"
                                }
                              >
                                {formatPercent(
                                  item.return_30d_percent,
                                  true,
                                  2,
                                  locale,
                                )}
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="max-w-sm px-5 py-4 align-middle">
                            <p className="text-xs leading-relaxed text-ink-secondary">
                              {formatRecommendationReason(item, locale, t)}
                            </p>
                            {item.redistributed_weights && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                                <Info className="h-3 w-3" />
                                {t.recommendations.redistributed}
                              </span>
                            )}
                          </td>
                          <td className="w-10 pr-3 text-right align-middle">
                            <ChevronRight
                              className="inline h-4 w-4 text-ink-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                              aria-hidden="true"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards */}
            <div className="grid grid-cols-1 gap-3.5 md:hidden">
              {visibleItems.map((item) => {
                const upsidePos = (item.analyst_upside_percent ?? 0) >= 0;
                const momPos = (item.return_30d_percent ?? 0) >= 0;

                return (
                  <SpotlightCard
                    key={item.ticker}
                    className="rounded-2xl p-4"
                    onClick={() => setPreviewItem(item)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/stock/${encodeURIComponent(item.ticker)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="min-w-0 flex-1"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-ink">
                            {item.ticker}
                          </span>
                          <SignalBadge signal={item.signal} />
                          <MarketStatusBadge
                            symbol={item.ticker}
                            serverStatus={item.market_status}
                            compact
                          />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          {item.name}
                        </p>
                      </Link>
                      <div
                        className="flex shrink-0 items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <WatchlistButton ticker={item.ticker} compact />
                        <ScoreBadge score={item.score} size="md" />
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-y border-line/60 py-2.5 font-mono text-xs tabular-nums">
                      <div>
                        <p className="font-sans text-[11px] text-ink-muted">
                          {t.recommendations.mobilePrice}
                        </p>
                        <p className="mt-0.5 text-ink">
                          {formatPrice(item.price, item.currency, locale)}{" "}
                          <span className="text-[10px] text-ink-muted">
                            {formatCurrencyCode(item.currency)}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-ink-muted">
                          {t.recommendations.mobileUpside}
                        </p>
                        <p
                          className={`mt-0.5 font-semibold ${
                            item.analyst_upside_percent === null
                              ? "text-ink-muted"
                              : upsidePos
                                ? "text-positive"
                                : "text-negative"
                          }`}
                        >
                          {formatPercent(
                            item.analyst_upside_percent,
                            true,
                            2,
                            locale,
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-[11px] text-ink-muted">
                          {t.recommendations.mobile30d}
                        </p>
                        <p
                          className={`mt-0.5 font-semibold ${
                            item.return_30d_percent === null
                              ? "text-ink-muted"
                              : momPos
                                ? "text-positive"
                                : "text-negative"
                          }`}
                        >
                          {formatPercent(
                            item.return_30d_percent,
                            true,
                            2,
                            locale,
                          )}
                        </p>
                      </div>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                      {formatRecommendationReason(item, locale, t)}
                    </p>
                  </SpotlightCard>
                );
              })}
            </div>
          </div>
        )
      ) : null}

      {/* Quick-Preview Slide-Over Drawer */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`${previewItem.ticker} — ${previewItem.name}`}
        >
          <div
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setPreviewItem(null)}
            aria-hidden="true"
          />

          <aside className="editorial-fade-in relative z-10 flex h-full w-full max-w-md flex-col bg-surface shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-line/70 p-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xl font-bold tracking-tight text-ink">
                    {previewItem.ticker}
                  </span>
                  <MarketStatusBadge
                    symbol={previewItem.ticker}
                    serverStatus={previewItem.market_status}
                    compact
                  />
                </div>
                <p className="mt-1 truncate text-sm text-ink-secondary">
                  {previewItem.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={t.recommendations.quickPreview.closeAria}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-elevated text-ink-secondary transition hover:text-ink ${FOCUS_RING}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-elevated/60 p-4">
                <div>
                  <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {formatPrice(
                      previewItem.price,
                      previewItem.currency,
                      locale,
                    )}{" "}
                    <span className="text-xs font-medium text-ink-muted">
                      {formatCurrencyCode(previewItem.currency)}
                    </span>
                  </p>
                  <p
                    className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                      previewItem.change_percent === null
                        ? "text-ink-muted"
                        : (previewItem.change_percent ?? 0) >= 0
                          ? "text-positive"
                          : "text-negative"
                    }`}
                  >
                    {t.recommendations.quickPreview.dayChange}:{" "}
                    {formatPercent(previewItem.change_percent, true, 2, locale)}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <ScoreBadge score={previewItem.score} size="lg" />
                  <SignalBadge signal={previewItem.signal} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="rounded-xl bg-elevated/60 p-3.5">
                  <p className="font-sans text-xs text-ink-muted">
                    {t.recommendations.colUpside}
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold ${
                      previewItem.analyst_upside_percent === null
                        ? "text-ink-muted"
                        : (previewItem.analyst_upside_percent ?? 0) >= 0
                          ? "text-positive"
                          : "text-negative"
                    }`}
                  >
                    {formatPercent(
                      previewItem.analyst_upside_percent,
                      true,
                      2,
                      locale,
                    )}
                  </p>
                </div>
                <div className="rounded-xl bg-elevated/60 p-3.5">
                  <p className="font-sans text-xs text-ink-muted">
                    {t.recommendations.colMomentum}
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold ${
                      previewItem.return_30d_percent === null
                        ? "text-ink-muted"
                        : (previewItem.return_30d_percent ?? 0) >= 0
                          ? "text-positive"
                          : "text-negative"
                    }`}
                  >
                    {formatPercent(
                      previewItem.return_30d_percent,
                      true,
                      2,
                      locale,
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  {t.recommendations.quickPreview.rationaleHeading}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {formatRecommendationReason(previewItem, locale, t)}
                </p>
                {previewItem.redistributed_weights && (
                  <p className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/12 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-300">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    {t.recommendations.redistributed}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 border-t border-line/70 p-6">
              <WatchlistButton ticker={previewItem.ticker} />
              <Link
                href={`/stock/${encodeURIComponent(previewItem.ticker)}`}
                className={`group inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-6px_rgba(17,34,77,0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_-6px_rgba(212,175,55,0.35)] ${FOCUS_RING}`}
              >
                <span>{t.recommendations.quickPreview.openFullAnalysis}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
