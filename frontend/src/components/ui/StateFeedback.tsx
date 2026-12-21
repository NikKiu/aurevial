"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw, SearchX, ServerCrash } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { ApiError } from "@/lib/api";
import { interpolate } from "@/locales";

const QUICK_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE", "SIE.DE", "RHM.DE"];

export function StateFeedback({
  error,
  ticker,
  onRetry,
  backHref = "/market",
  backLabel,
}: {
  error: Error | ApiError | string;
  ticker?: string;
  onRetry?: () => void;
  backHref?: string;
  backLabel?: string;
}) {
  const { t } = useTranslation();
  const apiError = error instanceof ApiError ? error : null;
  const message =
    typeof error === "string"
      ? error
      : apiError
      ? t.feedback.messages[apiError.code] ?? t.common.unknownError
      : error.message || t.common.unknownError;

  const isNotFound = apiError?.kind === "not_found";
  const isRateLimited = apiError?.kind === "rate_limited";
  const isBadRequest = apiError?.kind === "bad_request";
  const isSleeping = apiError?.kind === "sleeping" || apiError?.kind === "network";

  const heading = isNotFound
    ? ticker
      ? interpolate(t.feedback.notFoundWithTicker, { ticker })
      : t.feedback.notFoundGeneric
    : isRateLimited
    ? t.feedback.rateLimited
    : isBadRequest
    ? t.feedback.badRequest
    : isSleeping
    ? t.feedback.sleeping
    : t.feedback.genericError;

  return (
    <div
      role="alert"
      className="mx-auto max-w-2xl rounded-xl border border-line bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
            isNotFound || isRateLimited || isBadRequest
              ? "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-300"
              : isSleeping
              ? "border-brand/25 bg-brand-soft text-brand"
              : "border-negative-border bg-negative-soft text-negative"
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
          <h2 className="text-lg font-semibold tracking-tight text-ink">{heading}</h2>

          <p className="text-sm leading-relaxed text-ink-secondary">{message}</p>

          {isSleeping && (
            <p className="text-xs leading-relaxed text-ink-muted">
              {t.feedback.coldStartHint}
            </p>
          )}

          {isNotFound && ticker && (
            <div className="space-y-2 pt-1">
              <p className="text-xs text-ink-muted">
                {t.feedback.deSuffixHintBefore}{" "}
                <span className="font-mono text-ink">.DE</span> {t.feedback.deSuffixHintMiddle}{" "}
                <span className="font-mono text-ink">SAP.DE</span>
                {t.feedback.deSuffixHintAfter}
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_TICKERS.map((sym) => (
                  <Link
                    key={sym}
                    href={`/stock/${encodeURIComponent(sym)}`}
                    className="rounded-md border border-line bg-elevated px-2.5 py-1 font-mono text-xs text-ink transition hover:border-brand hover:text-brand"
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
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition hover:bg-brand-hover"
              >
                <RefreshCw className="h-4 w-4" />
                {t.common.retry}
              </button>
            )}
            <Link
              href={backHref}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
            >
              {backLabel ?? t.common.backToMarket}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
