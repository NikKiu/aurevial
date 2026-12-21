"use client";

import { useRouter } from "next/navigation";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { TickerAutocomplete } from "./TickerAutocomplete";

const CHIP_TICKERS = ["AAPL", "NVDA", "MSFT", "SAP.DE", "SIE.DE", "RHM.DE", "AFX.DE", "TSLA"];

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
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      <TickerAutocomplete
        id="ticker-search-input"
        initialValue={initialValue}
        variant={compact ? "compact-page" : "page"}
        placeholder={t.stock.searchPlaceholder}
        ariaLabel={t.stock.searchAria}
        showSubmitButton
      />

      {showChips && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-ink-muted">{t.stock.quickPick}</span>
          {CHIP_TICKERS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => router.push(`/stock/${encodeURIComponent(sym)}`)}
              className="cursor-pointer rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs text-ink-secondary transition hover:border-brand hover:text-brand"
            >
              {sym}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
