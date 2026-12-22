"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  HardDrive,
  Plus,
  RefreshCw,
  Star,
} from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { fetchStockDetail } from "@/lib/api";
import { formatPercent, formatPrice, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import { TICKER_MAX_LENGTH, validateTickerInput } from "@/lib/security";
import type { StockDetailResponse } from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { interpolate } from "@/locales";
import { WatchlistButton } from "./WatchlistButton";
import { useWatchlist } from "./WatchlistProvider";

const STARTER_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE"];

export function WatchlistView() {
  const { user, loading: authLoading } = useAuth();
  const { locale, t } = useTranslation();
  const router = useRouter();
  const {
    tickers,
    loading: listLoading,
    syncMode,
    migratedCount,
    error: listError,
    clearError,
    addTicker,
  } = useWatchlist();

  const [newTicker, setNewTicker] = useState("");
  const [hasInputError, setHasInputError] = useState(false);
  const inputError = hasInputError ? t.watchlist.invalidTickerError : null;
  const [snapshots, setSnapshots] = useState<Record<string, StockDetailResponse | null>>({});
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  const tickersKey = tickers.join(",");

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (listLoading) return;
    if (!tickersKey) {
      return;
    }

    const activeTickers = tickersKey.split(",").filter(Boolean);
    const controller = new AbortController();
    let active = true;

    const loadAll = async () => {
      await Promise.resolve();
      if (!active || controller.signal.aborted) return;
      setLoadingSnapshots(true);
      for (const symbol of activeTickers) {
        if (!active || controller.signal.aborted) break;
        try {
          const detail = await fetchStockDetail(symbol, "1M", controller.signal);
          if (!active) break;
          setSnapshots((prev) => ({ ...prev, [symbol]: detail }));
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") break;
          if (!active) break;
          setSnapshots((prev) => ({ ...prev, [symbol]: prev[symbol] ?? null }));
        }
      }
      if (active) setLoadingSnapshots(false);
    };

    void loadAll();

    return () => {
      active = false;
      controller.abort();
    };
  }, [listLoading, tickersKey, refreshToken]);

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateTickerInput(newTicker);
    if (!validation.valid) {
      setHasInputError(true);
      return;
    }
    setHasInputError(false);
    const ok = await addTicker(validation.normalized);
    if (ok) {
      setNewTicker("");
    }
  };

  if (authLoading || !user) return <div className="min-h-48" aria-live="polite" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.watchlist.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t.watchlist.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {syncMode === "supabase" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-positive-soft px-3 py-1 text-xs font-semibold text-positive">
              <Cloud className="h-3.5 w-3.5" />
              {t.watchlist.syncedSupabase}
            </span>
          ) : (
            <Link
              href="/login"
              className="editorial-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-ink-secondary transition hover:text-brand"
            >
              <HardDrive className="h-3.5 w-3.5" />
              {t.watchlist.storedLocally}
            </Link>
          )}

          {tickers.length > 0 && (
            <button
              id="refresh-watchlist"
              type="button"
              disabled={loadingSnapshots}
              onClick={() => setRefreshToken((v) => v + 1)}
              className="editorial-surface inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-elevated disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSnapshots ? "animate-spin" : ""}`} />
              {t.watchlist.refreshPrices}
            </button>
          )}
        </div>
      </div>

      {migratedCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-positive-soft px-4 py-2.5 text-xs font-medium text-positive">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {migratedCount === 1
              ? t.watchlist.migratedOne
              : interpolate(t.watchlist.migratedMany, { count: migratedCount })}
          </span>
        </div>
      )}

      {(listError || inputError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl bg-negative-soft px-4 py-2.5 text-xs font-medium text-negative"
        >
          <span>{inputError || listError}</span>
          {listError && (
            <button type="button" onClick={clearError} className="font-semibold underline">
              {t.common.ok}
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => void handleAdd(e)}
        className="editorial-surface flex flex-col gap-2.5 rounded-2xl p-4 sm:flex-row sm:items-center"
        noValidate
      >
        <input
          id="watchlist-add-input"
          type="text"
          maxLength={TICKER_MAX_LENGTH}
          spellCheck={false}
          autoComplete="off"
          value={newTicker}
          onChange={(e) => {
            setNewTicker(e.target.value);
            if (hasInputError) setHasInputError(false);
          }}
          placeholder={t.watchlist.addPlaceholder}
          className="flex-1 rounded-xl bg-elevated/70 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40"
        />
        <button
          id="watchlist-add-submit"
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-6px_rgba(17,34,77,0.38)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_-6px_rgba(212,175,55,0.35)]"
        >
          <Plus className="h-4 w-4" />
          {t.watchlist.addButton}
        </button>
      </form>

      {listLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="editorial-surface h-32 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : tickers.length === 0 ? (
        <div className="editorial-surface rounded-2xl p-8 text-center sm:p-10">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
            <Star className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-ink">{t.watchlist.emptyTitle}</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            {t.watchlist.emptyBody}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {STARTER_TICKERS.map((symbol) => (
              <button
                key={symbol}
                type="button"
                onClick={() => void addTicker(symbol)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-elevated px-3 py-1.5 font-mono text-xs font-semibold text-ink transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-soft hover:text-brand"
              >
                <Plus className="h-3 w-3" />
                {symbol}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {tickers.map((symbol) => {
            const detail = snapshots[symbol];
            const isPos = (detail?.change_percent ?? 0) >= 0;

            return (
              <SpotlightCard
                as="article"
                key={symbol}
                className="group flex flex-col justify-between rounded-2xl p-5 transition-all duration-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/stock/${encodeURIComponent(symbol)}`}
                        className="font-mono text-base font-semibold text-ink transition-colors duration-200 group-hover:text-brand hover:text-brand"
                      >
                        {symbol}
                      </Link>
                      <MarketStatusBadge
                        symbol={symbol}
                        exchange={detail?.exchange}
                        serverStatus={detail?.market_status}
                        compact
                      />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {detail ? detail.name : t.watchlist.loadingMeta}
                    </p>
                  </div>

                  <WatchlistButton ticker={symbol} compact />
                </div>

                {detail ? (
                  <div className="mt-4">
                    <div className="hairline-divider" aria-hidden="true" />
                    <div className="flex flex-wrap items-end justify-between gap-3 pt-3.5">
                      <div className="font-mono tabular-nums">
                        <p className="text-lg font-semibold text-ink">
                          {formatPrice(detail.price, detail.currency, locale)}{" "}
                          <span className="text-[11px] font-medium text-ink-muted">
                            {formatCurrencyCode(detail.currency)}
                          </span>
                        </p>
                        <p
                          className={`text-xs font-medium ${
                            detail.change_percent === null
                              ? "text-ink-muted"
                              : isPos
                              ? "text-positive"
                              : "text-negative"
                          }`}
                        >
                          {formatPercent(detail.change_percent, true, 2, locale)}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex items-center gap-2">
                          <SignalBadge signal={detail.score.signal} />
                          <ScoreBadge score={detail.score.total_score} size="sm" />
                        </div>
                        <p className="font-mono text-[10px] text-ink-muted tabular-nums">
                          {t.common.asOf}: {formatTimestamp(detail.updated_at, locale)}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="hairline-divider" aria-hidden="true" />
                    <div className="flex items-center justify-between pt-3.5 text-xs text-ink-muted">
                      <span>
                        {detail === null ? t.watchlist.unavailable : t.watchlist.loadingQuote}
                      </span>
                      <Link
                        href={`/stock/${encodeURIComponent(symbol)}`}
                        className="font-medium text-brand hover:underline"
                      >
                        {t.watchlist.openDetails}
                      </Link>
                    </div>
                  </div>
                )}
              </SpotlightCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
