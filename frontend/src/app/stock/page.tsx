import type { Metadata } from "next";
import Link from "next/link";

import { TickerSearchBar } from "@/components/stock/TickerSearchBar";
import { POPULAR_STOCKS } from "@/lib/stocks";

export const metadata: Metadata = {
  title: "Ticker-Suche",
  description:
    "Suche nach beliebigen US- und europäischen Aktien-Symbolen für Kurs-Charts, Analysten-Kursziele, News und Score-Details.",
};

export default function StockSearchPage() {
  const usStocks = POPULAR_STOCKS.filter((s) => s.region === "US");
  const deStocks = POPULAR_STOCKS.filter((s) => s.region === "DE");

  return (
    <div className="space-y-8">
      <section className="mx-auto max-w-3xl space-y-4 pt-2 sm:pt-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">
            Ticker-Suche & Detailanalyse
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Gib ein beliebiges Yahoo-Finance-Symbol ein, um Kursverlauf (<span className="font-mono text-slate-300">1M / 6M / 1Y</span>),
            Analysten-Kurszielspanne, Rating-Verteilung, News-Sentiment und die vollständige
            Score-Aufschlüsselung abzurufen. Für XETRA-Aktien nutze das Suffix{" "}
            <span className="font-mono text-slate-300">.DE</span> (z. B.{" "}
            <span className="font-mono text-slate-300">SAP.DE</span>).
          </p>
        </div>

        <TickerSearchBar />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            US-Leitwerte
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {usStocks.map((stock) => (
              <Link
                key={stock.ticker}
                href={`/stock/${encodeURIComponent(stock.ticker)}`}
                className="flex flex-col rounded-lg border border-slate-800/70 bg-[#0b1016] px-3.5 py-3 transition hover:border-sky-400/40 hover:bg-slate-800/40"
              >
                <span className="font-mono text-sm font-semibold text-slate-100">
                  {stock.ticker}
                </span>
                <span className="truncate text-xs text-slate-400">{stock.name}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            DAX / Deutschland (.DE)
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {deStocks.map((stock) => (
              <Link
                key={stock.ticker}
                href={`/stock/${encodeURIComponent(stock.ticker)}`}
                className="flex flex-col rounded-lg border border-slate-800/70 bg-[#0b1016] px-3.5 py-3 transition hover:border-sky-400/40 hover:bg-slate-800/40"
              >
                <span className="font-mono text-sm font-semibold text-slate-100">
                  {stock.ticker}
                </span>
                <span className="truncate text-xs text-slate-400">{stock.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
