"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { TICKER_MAX_LENGTH, validateTickerInput } from "@/lib/security";
import { POPULAR_STOCKS } from "@/lib/stocks";

const CHIP_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE", "SIE.DE", "RHM.DE", "TSLA", "AMZN"];

export function TickerSearchBar({
  initialValue = "",
  compact = false,
  showChips = true,
}: {
  initialValue?: string;
  compact?: boolean;
  showChips?: boolean;
}) {
  const router = useRouter();
  const [input, setInput] = useState(initialValue);
  const [focused, setFocused] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase();
    if (!q) return [];
    return POPULAR_STOCKS.filter(
      (entry) =>
        entry.ticker.toLowerCase().includes(q) || entry.name.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [input]);

  const navigateTo = (symbol: string) => {
    const result = validateTickerInput(symbol);
    if (!result.valid) {
      setValidationError(result.error || "Ungültiges Ticker-Symbol.");
      return;
    }
    setValidationError(null);
    setFocused(false);
    router.push(`/stock/${encodeURIComponent(result.normalized)}`);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateTo(input);
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleSubmit} className="relative" role="search" noValidate>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 ${
                compact ? "h-4 w-4" : "h-5 w-5"
              }`}
            />
            <input
              id="ticker-search-input"
              type="search"
              maxLength={TICKER_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (validationError) setValidationError(null);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              placeholder="Symbol oder Name eingeben (z. B. AAPL, NVDA, SAP.DE)"
              aria-label="Aktiensymbol oder Unternehmensname suchen"
              aria-invalid={Boolean(validationError)}
              className={`w-full rounded-xl border bg-[#0f141b] text-slate-100 placeholder:text-slate-500 transition focus:outline-none ${
                validationError
                  ? "border-rose-500/60 focus:border-rose-400"
                  : "border-slate-700/80 focus:border-sky-400/60"
              } ${compact ? "py-2.5 pl-10 pr-4 text-sm" : "py-3.5 pl-11 pr-4 text-sm sm:text-base"}`}
            />

            {focused && suggestions.length > 0 && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-700/80 bg-[#0f141b] shadow-2xl"
              >
                {suggestions.map((entry) => (
                  <li key={entry.ticker}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        navigateTo(entry.ticker);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition hover:bg-slate-800/70"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-100">
                          {entry.ticker}
                        </span>
                        <span className="ml-2 text-xs text-slate-400">{entry.name}</span>
                      </div>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {entry.region}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            id="ticker-search-submit"
            type="submit"
            className={`shrink-0 rounded-xl bg-sky-500 px-5 font-semibold text-slate-950 transition hover:bg-sky-400 ${
              compact ? "py-2.5 text-sm" : "py-3.5 text-sm"
            }`}
          >
            Analysieren
          </button>
        </div>

        {validationError && (
          <p role="alert" className="mt-2 text-xs text-rose-400">
            {validationError}
          </p>
        )}
      </form>

      {showChips && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-slate-500">Schnellwahl:</span>
          {CHIP_TICKERS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => navigateTo(sym)}
              className="rounded-md border border-slate-800 bg-[#0f141b] px-2.5 py-1 font-mono text-xs text-slate-300 transition hover:border-sky-400/50 hover:text-sky-300"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
