"use client";

import { useMemo } from "react";
import { Newspaper, TrendingDown, TrendingUp } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { formatTimestamp } from "@/lib/format";
import { buildLocalizedDailyReport } from "@/lib/localizedContent";
import type { DailyMarketReport, IndexQuote, MoverItem, NewsItem } from "@/lib/types";

const MOOD_STYLES = {
  bullish: {
    badge: "bg-positive-soft text-positive",
    Icon: TrendingUp,
  },
  neutral: {
    badge: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    Icon: Newspaper,
  },
  bearish: {
    badge: "bg-negative-soft text-negative",
    Icon: TrendingDown,
  },
};

export function DailyReportPanel({
  report,
  indices,
  gainers,
  losers,
  news,
}: {
  report: DailyMarketReport;
  indices: IndexQuote[];
  gainers: MoverItem[];
  losers: MoverItem[];
  news: NewsItem[];
}) {
  const { locale, t } = useTranslation();
  const mood = MOOD_STYLES[report.market_mood] || MOOD_STYLES.neutral;
  const MoodIcon = mood.Icon;

  const localized = useMemo(
    () => buildLocalizedDailyReport(report, indices, gainers, losers, news, locale, t),
    [report, indices, gainers, losers, news, locale, t]
  );

  return (
    <article className="editorial-surface rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${mood.badge}`}
        >
          <MoodIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {t.market.moodPrefix}: {localized.moodLabel}
        </span>
        <time className="font-mono text-xs text-ink-muted tabular-nums">
          {t.common.asOf}: {formatTimestamp(report.generated_at, locale)}
        </time>
      </div>

      <div className="mt-6 space-y-6">
        <div>
          <h2 className="max-w-[34ch] text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[1.75rem]">
            {localized.headline}
          </h2>
          <p className="mt-3 max-w-[65ch] text-[15px] leading-[1.7] text-ink-secondary">
            {localized.summary}
          </p>
        </div>

        {localized.highlights.length > 0 && (
          <div className="border-t border-line/70 pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {t.market.keyHighlights}
            </h3>
            <ul className="mt-3.5 max-w-[65ch] space-y-2.5">
              {localized.highlights.map((point, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 text-sm leading-relaxed text-ink-secondary"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {localized.sections.length > 0 && (
          <div className="grid grid-cols-1 gap-6 border-t border-line/70 pt-6 md:grid-cols-3">
            {localized.sections.map((section) => (
              <div key={section.heading} className="space-y-1.5">
                <h3 className="text-sm font-semibold text-ink">{section.heading}</h3>
                <p className="text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
