"use client";

import { formatIndexPoints, formatPercent } from "@/lib/format";
import type { IndexQuote } from "@/lib/types";
import { Sparkline } from "@/components/ui/Sparkline";

export function IndexStrip({ indices }: { indices: IndexQuote[] }) {
  return (
    <section aria-label="Wichtigste Leitindizes">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {indices.map((idx) => {
          const isPositive = (idx.change_percent ?? 0) >= 0;
          const hasData = idx.price !== null;

          return (
            <div
              key={idx.symbol}
              className="flex flex-col justify-between rounded-xl border border-line bg-surface p-4 transition hover:border-line-strong"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-semibold text-ink">{idx.name}</h2>
                    <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
                      {idx.region}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">{idx.symbol}</p>
                </div>
                <Sparkline values={idx.sparkline} positive={isPositive} className="h-7 w-16 shrink-0" />
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-2">
                <span className="font-mono text-lg font-semibold tracking-tight text-ink tabular-nums">
                  {hasData ? formatIndexPoints(idx.price) : "—"}
                </span>
                <span
                  className={`font-mono text-xs font-medium tabular-nums ${
                    !hasData
                      ? "text-ink-muted"
                      : isPositive
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {hasData ? formatPercent(idx.change_percent) : "n. v."}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
