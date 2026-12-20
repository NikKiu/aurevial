"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Info, RefreshCw } from "lucide-react";

import { fetchRecommendations } from "@/lib/api";
import { formatPercent, formatPrice, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { RecommendationsResponse, SignalCategory } from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { RecommendationsSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { WatchlistButton } from "@/components/watchlist/WatchlistButton";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";

type FilterKey = "ALL" | "WATCHLIST" | SignalCategory;

const FILTER_OPTIONS: { key: FilterKey; label: string; id: string }[] = [
  { key: "ALL", label: "Alle", id: "filter-all" },
  { key: "WATCHLIST", label: "Meine Watchlist", id: "filter-watchlist" },
  { key: "Strong Buy", label: "Strong Buy", id: "filter-strong-buy" },
  { key: "Watch", label: "Watch", id: "filter-watch" },
  { key: "Hold", label: "Hold", id: "filter-hold" },
  { key: "Avoid", label: "Avoid", id: "filter-avoid" },
];

export function RecommendationsView() {
  const { tickers: watchedTickers, isWatched } = useWatchlist();
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>("ALL");
  const [data, setData] = useState<RecommendationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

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
      setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const signalParam =
      selectedFilter === "ALL" || selectedFilter === "WATCHLIST" ? undefined : selectedFilter;

    fetchRecommendations(signalParam, controller.signal)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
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
    if (nextFilter !== "WATCHLIST" && selectedFilter !== "WATCHLIST") {
      setLoading(true);
    } else if (nextFilter !== "WATCHLIST") {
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
            Kaufempfehlungen
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Watchlist sortiert nach Gesamtscore (0–100): 45 % Analysten · 30 % News-Sentiment · 25 %
            Momentum.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-xs text-ink-muted">
              Aktualisiert: {formatTimestamp(data.updated_at)}
            </span>
          )}
          <button
            id="refresh-recommendations"
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadData(selectedFilter, true)}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-elevated disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Aktualisieren
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Signal-Filter">
        {FILTER_OPTIONS.map((option) => {
          const active = selectedFilter === option.key;
          const count = countFor(option.key);
          return (
            <button
              key={option.key}
              id={option.id}
              type="button"
              onClick={() => handleSelectFilter(option.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                active
                  ? "border-brand/40 bg-brand-soft text-brand"
                  : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
              }`}
            >
              <span>{option.label}</span>
              {count !== null && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                    active ? "bg-brand/15 text-brand" : "bg-elevated text-ink-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {selectedFilter === "WATCHLIST" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs text-ink-secondary">
          <span>
            Zeigt gemerkte Aktien aus der Standard-Watchlist. Eigene Ticker außerhalb dieser Liste
            findest du komplett in deiner persönlichen Watchlist.
          </span>
          <Link href="/watchlist" className="font-semibold text-brand hover:underline">
            Zur vollständigen Watchlist →
          </Link>
        </div>
      )}

      {loading && !data ? (
        <RecommendationsSkeleton />
      ) : error && !data ? (
        <StateFeedback error={error} onRetry={() => void loadData(selectedFilter, false)} />
      ) : data ? (
        visibleItems.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-8 text-center">
            <p className="text-sm text-ink-secondary">
              {selectedFilter === "WATCHLIST" ? (
                <>
                  Du hast aktuell noch keinen Titel aus dieser Übersicht in deiner Watchlist
                  gespeichert.
                </>
              ) : (
                <>
                  Aktuell entspricht kein Titel dem Filter{" "}
                  <span className="font-semibold text-ink">„{selectedFilter}“</span>.
                </>
              )}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleSelectFilter("ALL")}
                className="rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink transition hover:border-brand hover:text-brand"
              >
                Alle Titel anzeigen
              </button>
              {selectedFilter === "WATCHLIST" && (
                <Link
                  href="/watchlist"
                  className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-hover"
                >
                  Watchlist öffnen
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className={loading ? "opacity-70 transition-opacity" : "transition-opacity"}>
            <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-elevated/60 text-xs font-medium uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th className="px-4 py-3.5 text-center" aria-label="Merken">
                        ★
                      </th>
                      <th className="px-4 py-3.5">Aktie</th>
                      <th className="px-4 py-3.5 text-right">Kurs</th>
                      <th className="px-4 py-3.5 text-center">Score</th>
                      <th className="px-4 py-3.5">Signal</th>
                      <th className="px-4 py-3.5 text-right">Upside (Ø)</th>
                      <th className="px-4 py-3.5 text-right">30T-Momentum</th>
                      <th className="px-5 py-3.5">Begründung</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibleItems.map((item) => {
                      const upsidePos = (item.analyst_upside_percent ?? 0) >= 0;
                      const momPos = (item.return_30d_percent ?? 0) >= 0;
                      const dayPos = (item.change_percent ?? 0) >= 0;

                      return (
                        <tr
                          key={item.ticker}
                          className="group transition hover:bg-elevated/50"
                        >
                          <td className="px-4 py-4 text-center align-middle">
                            <WatchlistButton ticker={item.ticker} compact />
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <Link
                              href={`/stock/${encodeURIComponent(item.ticker)}`}
                              className="block space-y-1"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-mono text-sm font-semibold text-ink group-hover:text-brand">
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
                              {formatPrice(item.price, item.currency)}{" "}
                              <span className="text-[10px] text-ink-muted">
                                {formatCurrencyCode(item.currency)}
                              </span>
                            </p>
                            <p
                              className={`text-xs ${
                                item.change_percent === null
                                  ? "text-ink-muted"
                                  : dayPos
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {formatPercent(item.change_percent)}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <div className="flex justify-center">
                              <ScoreBadge score={item.score} size="md" />
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle">
                            <SignalBadge signal={item.signal} />
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-mono tabular-nums">
                            {item.analyst_upside_percent !== null ? (
                              <span
                                className={
                                  upsidePos
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }
                              >
                                {formatPercent(item.analyst_upside_percent)}
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-mono tabular-nums">
                            {item.return_30d_percent !== null ? (
                              <span
                                className={
                                  momPos
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }
                              >
                                {formatPercent(item.return_30d_percent)}
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="max-w-sm px-5 py-4 align-middle">
                            <p className="text-xs leading-relaxed text-ink-secondary">
                              {item.reason}
                            </p>
                            {item.redistributed_weights && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                                <Info className="h-3 w-3" />
                                Gewichte teilweise umverteilt
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:hidden">
              {visibleItems.map((item) => {
                const upsidePos = (item.analyst_upside_percent ?? 0) >= 0;
                const momPos = (item.return_30d_percent ?? 0) >= 0;

                return (
                  <div
                    key={item.ticker}
                    className="rounded-xl border border-line bg-surface p-4 transition hover:border-line-strong"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/stock/${encodeURIComponent(item.ticker)}`}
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
                        <p className="mt-0.5 truncate text-xs text-ink-muted">{item.name}</p>
                      </Link>
                      <div className="flex shrink-0 items-center gap-2">
                        <WatchlistButton ticker={item.ticker} compact />
                        <ScoreBadge score={item.score} size="md" />
                      </div>
                    </div>

                    <Link
                      href={`/stock/${encodeURIComponent(item.ticker)}`}
                      className="mt-3 block"
                    >
                      <div className="grid grid-cols-3 gap-2 border-y border-line py-2.5 font-mono text-xs tabular-nums">
                        <div>
                          <p className="font-sans text-[11px] text-ink-muted">Kurs</p>
                          <p className="mt-0.5 text-ink">
                            {formatPrice(item.price, item.currency)}{" "}
                            <span className="text-[10px] text-ink-muted">
                              {formatCurrencyCode(item.currency)}
                            </span>
                          </p>
                        </div>
                        <div>
                          <p className="font-sans text-[11px] text-ink-muted">Upside</p>
                          <p
                            className={`mt-0.5 ${
                              item.analyst_upside_percent === null
                                ? "text-ink-muted"
                                : upsidePos
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {formatPercent(item.analyst_upside_percent)}
                          </p>
                        </div>
                        <div>
                          <p className="font-sans text-[11px] text-ink-muted">30T</p>
                          <p
                            className={`mt-0.5 ${
                              item.return_30d_percent === null
                                ? "text-ink-muted"
                                : momPos
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {formatPercent(item.return_30d_percent)}
                          </p>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                        {item.reason}
                      </p>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
