"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { fetchMarketReport } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { localizeMarketWarnings } from "@/lib/localizedContent";
import type { MarketReportResponse } from "@/lib/types";
import { MarketReportSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { DailyReportPanel } from "./DailyReportPanel";
import { IndexStrip } from "./IndexStrip";
import { MoversPanel } from "./MoversPanel";
import { NewsFeed } from "./NewsFeed";

export function MarketReportView() {
  const { locale, t } = useTranslation();
  const [data, setData] = useState<MarketReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const unknownErrorRef = useRef(t.common.unknownError);
  useEffect(() => {
    unknownErrorRef.current = t.common.unknownError;
  }, [t.common.unknownError]);

  const loadReport = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const response = await fetchMarketReport();
      setData(response);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(err instanceof Error ? err : new Error(unknownErrorRef.current));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchMarketReport(controller.signal)
      .then((response) => {
        if (!active) return;
        setData(response);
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
  }, []);

  const localizedWarnings = data
    ? localizeMarketWarnings(data.warnings, data.warning_keys, t)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.market.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t.market.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              {t.common.updatedAt}: {formatTimestamp(data.updated_at, locale)}
            </span>
          )}
          <button
            id="refresh-market-report"
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadReport(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-elevated disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {loading && !data ? (
        <MarketReportSkeleton />
      ) : error && !data ? (
        <StateFeedback
          error={error}
          onRetry={() => void loadReport(false)}
          backHref="/"
          backLabel={t.common.backToHome}
        />
      ) : data ? (
        <>
          {localizedWarnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              {localizedWarnings.join(" ")}
            </div>
          )}

          <IndexStrip indices={data.indices} updatedAt={data.updated_at} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
            <div className="space-y-6 lg:col-span-2">
              <DailyReportPanel
                report={data.report}
                indices={data.indices}
                gainers={data.top_gainers}
                losers={data.top_losers}
                news={data.news}
              />
              <NewsFeed title={t.market.newsTitle} items={data.news} showHubLink />
            </div>
            <div className="lg:col-span-1">
              <MoversPanel gainers={data.top_gainers} losers={data.top_losers} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
