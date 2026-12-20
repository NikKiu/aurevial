"use client";

import { Newspaper, TrendingDown, TrendingUp } from "lucide-react";

import { formatTimestamp } from "@/lib/format";
import type { DailyMarketReport } from "@/lib/types";

const MOOD_STYLES = {
  bullish: {
    badge: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400",
    Icon: TrendingUp,
  },
  neutral: {
    badge: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    Icon: Newspaper,
  },
  bearish: {
    badge: "border-rose-500/25 bg-rose-500/10 text-rose-400",
    Icon: TrendingDown,
  },
};

export function DailyReportPanel({ report }: { report: DailyMarketReport }) {
  const mood = MOOD_STYLES[report.market_mood] || MOOD_STYLES.neutral;
  const MoodIcon = mood.Icon;

  return (
    <article className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-4">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${mood.badge}`}
          >
            <MoodIcon className="h-3.5 w-3.5" />
            Stimmung: {report.mood_label}
          </span>
        </div>
        <time className="font-mono text-xs text-slate-500">
          Stand: {formatTimestamp(report.generated_at)}
        </time>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
            {report.headline}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-[15px]">
            {report.summary}
          </p>
        </div>

        {report.highlights.length > 0 && (
          <div className="border-t border-slate-800/70 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Wichtigste Punkte
            </h3>
            <ul className="mt-2.5 space-y-2">
              {report.highlights.map((point, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-300"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400/80"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {report.sections.length > 0 && (
          <div className="grid grid-cols-1 gap-4 border-t border-slate-800/70 pt-4 md:grid-cols-3">
            {report.sections.map((section) => (
              <div key={section.heading} className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-100">{section.heading}</h3>
                <p className="text-xs leading-relaxed text-slate-400 sm:text-[13px]">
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
