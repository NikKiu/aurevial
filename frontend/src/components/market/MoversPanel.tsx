"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { formatPercent, formatPrice } from "@/lib/format";
import type { MoverItem } from "@/lib/types";

function MoverList({
  title,
  items,
  positive,
}: {
  title: string;
  items: MoverItem[];
  positive: boolean;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="mb-3 flex items-center gap-2 border-b border-line pb-3">
        {positive ? (
          <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
        )}
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-xs text-ink-muted">Aktuell keine Daten verfügbar.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => {
            const isGain = item.change_percent >= 0;
            return (
              <li key={item.ticker}>
                <Link
                  href={`/stock/${encodeURIComponent(item.ticker)}`}
                  className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition hover:bg-elevated"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold text-ink">{item.ticker}</p>
                    <p className="truncate text-xs text-ink-muted">{item.name}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <p className="text-sm text-ink">
                      {formatPrice(item.price, item.currency)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        isGain
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatPercent(item.change_percent)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function MoversPanel({
  gainers,
  losers,
}: {
  gainers: MoverItem[];
  losers: MoverItem[];
}) {
  return (
    <section aria-label="Top Mover" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1">
      <MoverList title="Top Gewinner" items={gainers} positive />
      <MoverList title="Top Verlierer" items={losers} positive={false} />
    </section>
  );
}
