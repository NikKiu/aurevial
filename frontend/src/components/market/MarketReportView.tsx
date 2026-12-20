"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import { fetchMarketReport } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { MarketReportResponse } from "@/lib/types";
import { MarketReportSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { DailyReportPanel } from "./DailyReportPanel";
import { IndexStrip } from "./IndexStrip";
import { MoversPanel } from "./MoversPanel";
import { NewsFeed } from "./NewsFeed";

export function MarketReportView() {
  const [data, setData] = useState<MarketReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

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
      setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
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
        setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
            Markt-Report
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Globale Leitindizes, täglicher Überblick, Top Mover und News-Sentiment auf einen Blick.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-xs text-slate-500">
              Aktualisiert: {formatTimestamp(data.updated_at)}
            </span>
          )}
          <button
            id="refresh-market-report"
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadReport(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700/70 bg-[#0f141b] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800/70 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Aktualisieren
          </button>
        </div>
      </div>

      {loading && !data ? (
        <MarketReportSkeleton />
      ) : error && !data ? (
        <StateFeedback error={error} onRetry={() => void loadReport(false)} />
      ) : data ? (
        <>
          {data.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-2.5 text-xs text-amber-200/90">
              {data.warnings.join(" ")}
            </div>
          )}

          <IndexStrip indices={data.indices} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
            <div className="space-y-6 lg:col-span-2">
              <DailyReportPanel report={data.report} />
              <NewsFeed title="Aktuelle Markt-News & Sentiment" items={data.news} />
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
