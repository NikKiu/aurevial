"use client";

import Link from "next/link";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { TickerSearchBar } from "@/components/stock/TickerSearchBar";
import { POPULAR_STOCKS } from "@/lib/stocks";

export function StockSearchView() {
  const { t } = useTranslation();
  const usStocks = POPULAR_STOCKS.filter((s) => s.region === "US");
  const deStocks = POPULAR_STOCKS.filter((s) => s.region === "DE");

  return (
    <div className="space-y-8">
      <section className="mx-auto max-w-3xl space-y-4 pt-2 sm:pt-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.stock.searchPageTitle}
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {t.stock.searchPageIntroBefore}
            <span className="font-mono text-ink">1M / 6M / 1Y</span>
            {t.stock.searchPageIntroMiddle}{" "}
            <span className="font-mono text-ink">.DE</span> {t.stock.searchPageIntroAfter}{" "}
            <span className="font-mono text-ink">SAP.DE</span>).
          </p>
        </div>

        <TickerSearchBar />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-muted">
            {t.stock.usBlueChips}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {usStocks.map((stock) => (
              <Link
                key={stock.ticker}
                href={`/stock/${encodeURIComponent(stock.ticker)}`}
                className="flex flex-col rounded-lg border border-line bg-canvas px-3.5 py-3 transition hover:border-brand hover:bg-elevated/60"
              >
                <span className="font-mono text-sm font-semibold text-ink">{stock.ticker}</span>
                <span className="truncate text-xs text-ink-secondary">{stock.name}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-muted">
            {t.stock.deBlueChips}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {deStocks.map((stock) => (
              <Link
                key={stock.ticker}
                href={`/stock/${encodeURIComponent(stock.ticker)}`}
                className="flex flex-col rounded-lg border border-line bg-canvas px-3.5 py-3 transition hover:border-brand hover:bg-elevated/60"
              >
                <span className="font-mono text-sm font-semibold text-ink">{stock.ticker}</span>
                <span className="truncate text-xs text-ink-secondary">{stock.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
