"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, SearchX, ServerCrash } from "lucide-react";

import { ApiError } from "@/lib/api";

const QUICK_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE", "SIE.DE", "RHM.DE"];

export function StateFeedback({
  error,
  ticker,
  onRetry,
}: {
  error: Error | ApiError | string;
  ticker?: string;
  onRetry?: () => void;
}) {
  const apiError = error instanceof ApiError ? error : null;
  const message =
    typeof error === "string"
      ? error
      : error.message || "Ein unerwarteter Fehler ist aufgetreten.";

  const isNotFound = apiError?.kind === "not_found";
  const isRateLimited = apiError?.kind === "rate_limited";
  const isBadRequest = apiError?.kind === "bad_request";
  const isSleeping = apiError?.kind === "sleeping" || apiError?.kind === "network";

  return (
    <div
      role="alert"
      className="mx-auto max-w-2xl rounded-xl border border-slate-700/60 bg-[#0f141b] p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
            isNotFound || isRateLimited || isBadRequest
              ? "border-amber-500/25 bg-amber-500/10 text-amber-300"
              : isSleeping
              ? "border-sky-500/25 bg-sky-500/10 text-sky-400"
              : "border-rose-500/25 bg-rose-500/10 text-rose-400"
          }`}
        >
          {isNotFound || isBadRequest ? (
            <SearchX className="h-5 w-5" />
          ) : isSleeping ? (
            <ServerCrash className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <h2 className="text-lg font-semibold tracking-tight text-slate-100">
            {isNotFound
              ? `Ticker „${ticker || "Unbekannt"}“ nicht gefunden`
              : isRateLimited
              ? "Anfragelimit erreicht"
              : isBadRequest
              ? "Ungültiges Symbol oder Anfrageformat"
              : isSleeping
              ? "Analyse-Backend startet oder ist nicht erreichbar"
              : "Daten konnten nicht geladen werden"}
          </h2>

          <p className="text-sm leading-relaxed text-slate-400">{message}</p>

          {isSleeping && (
            <p className="text-xs leading-relaxed text-slate-500">
              Hinweis: Auf kostenlosen Cloud-Instanzen (z. B. Hugging Face Spaces) schläft das
              Backend nach Inaktivität kurz ein. Ein Kaltstart dauert typischerweise 15–30 Sekunden.
            </p>
          )}

          {isNotFound && (
            <div className="space-y-2 pt-1">
              <p className="text-xs text-slate-500">
                Für deutsche Aktien nutze bitte das Yahoo-Finance-Kürzel mit Börsen-Suffix{" "}
                <span className="font-mono text-slate-300">.DE</span> (z. B.{" "}
                <span className="font-mono text-slate-300">SAP.DE</span>).
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TICKERS.map((sym) => (
                  <Link
                    key={sym}
                    href={`/stock/${encodeURIComponent(sym)}`}
                    className="rounded-md border border-slate-700/70 bg-slate-800/50 px-2.5 py-1 font-mono text-xs text-slate-200 transition hover:border-sky-400/50 hover:text-sky-300"
                  >
                    {sym}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {onRetry && (
              <button
                id="retry-button"
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500/15 px-4 py-2 text-sm font-medium text-sky-300 ring-1 ring-sky-400/30 transition hover:bg-sky-500/25"
              >
                <RefreshCw className="h-4 w-4" />
                Erneut versuchen
              </button>
            )}
            <Link
              href="/"
              className="rounded-lg border border-slate-700/60 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-slate-500/70 hover:text-slate-100"
            >
              Zum Markt-Report
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
