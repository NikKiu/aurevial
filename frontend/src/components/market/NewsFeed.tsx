"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { formatRelativeTime } from "@/lib/format";
import { getSafeExternalUrl } from "@/lib/security";
import type { NewsItem, SentimentLabel } from "@/lib/types";

const SENTIMENT_META: Record<SentimentLabel, { label: string; className: string }> = {
  positive: {
    label: "Positiv",
    className: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400",
  },
  neutral: {
    label: "Neutral",
    className: "border-slate-600/40 bg-slate-700/25 text-slate-300",
  },
  negative: {
    label: "Negativ",
    className: "border-rose-500/25 bg-rose-500/10 text-rose-400",
  },
};

export function NewsFeed({
  title = "Markt-Nachrichten",
  items,
  emptyMessage = "Aktuell liegen keine Nachrichten vor.",
}: {
  title?: string;
  items: NewsItem[];
  emptyMessage?: string;
}) {
  return (
    <section className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between border-b border-slate-800/70 pb-3">
        <h2 className="text-base font-semibold tracking-tight text-slate-100">{title}</h2>
        <span className="font-mono text-xs text-slate-500">{items.length} Artikel</span>
      </div>

      {items.length === 0 ? (
        <p className="py-6 text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-slate-800/60">
          {items.map((item, idx) => {
            const sentiment = SENTIMENT_META[item.sentiment_label] || SENTIMENT_META.neutral;
            const relTime = formatRelativeTime(item.published_at);
            const safeLink = getSafeExternalUrl(item.link);

            return (
              <li key={`${item.title}-${idx}`} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {safeLink ? (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-start gap-1.5 text-sm font-medium leading-snug text-slate-100 transition hover:text-sky-300"
                      >
                        <span>{item.title}</span>
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 transition group-hover:text-sky-400" />
                      </a>
                    ) : (
                      <p className="text-sm font-medium leading-snug text-slate-100">{item.title}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      <span className="text-slate-400">{item.publisher}</span>
                      {relTime && <span>· {relTime}</span>}
                      {item.related_ticker && (
                        <Link
                          href={`/stock/${encodeURIComponent(item.related_ticker)}`}
                          className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[11px] text-sky-300 transition hover:bg-slate-700"
                        >
                          {item.related_ticker}
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-start">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${sentiment.className}`}
                    >
                      {sentiment.label}
                    </span>
                    <span className="w-8 text-right font-mono text-xs text-slate-400 tabular-nums">
                      {Math.round(item.sentiment_score)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
