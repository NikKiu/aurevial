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

import { fetchStockDetail } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import { formatCurrencyCode } from "@/lib/marketHours";
import { formatPercent, formatPrice, formatTimestamp } from "@/lib/format";
import { TICKER_MAX_LENGTH, validateTickerInput } from "@/lib/security";
import type { StockDetailResponse } from "@/lib/types";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { WatchlistButton } from "./WatchlistButton";
import { useWatchlist } from "./WatchlistProvider";

const STARTER_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE"];

export function WatchlistView() {
  const { user, loading: authLoading } = useAuth();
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
  const [inputError, setInputError] = useState<string | null>(null);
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
      setInputError(validation.error || "Ungültiges Ticker-Symbol.");
      return;
    }
    setInputError(null);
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
            Persönliche Watchlist
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Behalte deine favorisierten Aktien samt Kurs, Marktstatus, Score und Währung im Blick.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {syncMode === "supabase" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <Cloud className="h-3.5 w-3.5" />
              Synchronisiert via Supabase
            </span>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-secondary transition hover:border-brand hover:text-brand"
            >
              <HardDrive className="h-3.5 w-3.5" />
              Lokal gespeichert · Zum Login
            </Link>
          )}

          {tickers.length > 0 && (
            <button
              id="refresh-watchlist"
              type="button"
              disabled={loadingSnapshots}
              onClick={() => setRefreshToken((v) => v + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-elevated disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSnapshots ? "animate-spin" : ""}`} />
              Kurse aktualisieren
            </button>
          )}
        </div>
      </div>

      {migratedCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {migratedCount} lokal gespeicherte{migratedCount === 1 ? "r Titel" : " Titel"} wurde
            {migratedCount === 1 ? "" : "n"} automatisch in dein Supabase-Konto übernommen.
          </span>
        </div>
      )}

      {(listError || inputError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <span>{inputError || listError}</span>
          {listError && (
            <button type="button" onClick={clearError} className="font-semibold underline">
              OK
            </button>
          )}
        </div>
      )}

      {/* Quick-add ticker form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center"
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
            if (inputError) setInputError(null);
          }}
          placeholder="Ticker hinzufügen (z. B. AAPL, SAP.DE, NVDA)"
          className="flex-1 rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
        />
        <button
          id="watchlist-add-submit"
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          Hinzufügen
        </button>
      </form>

      {listLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-xl border border-line bg-surface" />
          ))}
        </div>
      ) : tickers.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center sm:p-10">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
            <Star className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-ink">Deine Watchlist ist noch leer</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">
            Markiere Aktien in den Kaufempfehlungen, im Markt-Report oder in der Detailansicht —
            oder starte direkt mit einem der Beispiele unten.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {STARTER_TICKERS.map((symbol) => (
              <button
                key={symbol}
                type="button"
                onClick={() => void addTicker(symbol)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 font-mono text-xs font-semibold text-ink transition hover:border-brand hover:text-brand"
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
              <article
                key={symbol}
                className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 transition hover:border-line-strong"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/stock/${encodeURIComponent(symbol)}`}
                        className="font-mono text-base font-semibold text-ink transition hover:text-brand"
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
                      {detail ? detail.name : "Lade Stammdaten …"}
                    </p>
                  </div>

                  <WatchlistButton ticker={symbol} compact />
                </div>

                {detail ? (
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-3.5">
                    <div className="font-mono tabular-nums">
                      <p className="text-lg font-semibold text-ink">
                        {formatPrice(detail.price, detail.currency)}{" "}
                        <span className="text-[11px] font-medium text-ink-muted">
                          {formatCurrencyCode(detail.currency)}
                        </span>
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          detail.change_percent === null
                            ? "text-ink-muted"
                            : isPos
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatPercent(detail.change_percent)}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="flex items-center gap-2">
                        <SignalBadge signal={detail.score.signal} />
                        <ScoreBadge score={detail.score.total_score} size="sm" />
                      </div>
                      <p className="font-mono text-[10px] text-ink-muted">
                        Stand: {formatTimestamp(detail.updated_at)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5 text-xs text-ink-muted">
                    <span>
                      {detail === null
                        ? "Live-Daten vorübergehend nicht verfügbar."
                        : "Lade aktuellen Kurs & Score …"}
                    </span>
                    <Link
                      href={`/stock/${encodeURIComponent(symbol)}`}
                      className="font-medium text-brand hover:underline"
                    >
                      Details öffnen
                    </Link>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
