"use client";

import { useMemo } from "react";
import { Newspaper, TrendingDown, TrendingUp } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { formatTimestamp } from "@/lib/format";
import { buildLocalizedDailyReport } from "@/lib/localizedContent";
import type { DailyMarketReport, IndexQuote, MoverItem, NewsItem } from "@/lib/types";

const MOOD_STYLES = {
  bullish: {
    badge:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 dark:border-emerald-400/25",
    Icon: TrendingUp,
  },
  neutral: {
    badge:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300 dark:border-amber-400/25",
    Icon: Newspaper,
  },
  bearish: {
    badge:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400 dark:border-rose-400/25",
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
    <article className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${mood.badge}`}
        >
          <MoodIcon className="h-3.5 w-3.5" />
          {t.market.moodPrefix}: {localized.moodLabel}
        </span>
        <time className="font-mono text-xs text-ink-muted tabular-nums">
          {t.common.asOf}: {formatTimestamp(report.generated_at, locale)}
        </time>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {localized.headline}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
            {localized.summary}
          </p>
        </div>

        {localized.highlights.length > 0 && (
          <div className="border-t border-line pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t.market.keyHighlights}
            </h3>
            <ul className="mt-2.5 space-y-2">
              {localized.highlights.map((point, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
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
          <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 md:grid-cols-3">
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
