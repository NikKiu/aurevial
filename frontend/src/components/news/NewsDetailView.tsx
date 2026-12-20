"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Clock, ExternalLink } from "lucide-react";

import { fetchNewsDetail } from "@/lib/api";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";
import { getSafeExternalUrl, getSafeImageUrl } from "@/lib/security";
import type { NewsDetailResponse, SentimentLabel } from "@/lib/types";
import { NewsDetailSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";

const SENTIMENT_META: Record<SentimentLabel, { label: string; className: string }> = {
  positive: {
    label: "Positiv",
    className: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  neutral: {
    label: "Neutral",
    className: "border-line bg-elevated text-ink-secondary",
  },
  negative: {
    label: "Negativ",
    className: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
};

export function NewsDetailView({ id }: { id: string }) {
  const [data, setData] = useState<NewsDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNewsDetail(id);
      setData(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchNewsDetail(id, controller.signal)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id]);

  if (loading && !data) {
    return <NewsDetailSkeleton />;
  }

  if (error && !data) {
    return (
      <StateFeedback
        error={error}
        onRetry={() => void loadDetail()}
        backHref="/news"
        backLabel="Zurück zum News-Hub"
      />
    );
  }

  if (!data) {
    return null;
  }

  const sentiment = SENTIMENT_META[data.sentiment_label] || SENTIMENT_META.neutral;
  const safeHeroImage = getSafeImageUrl(data.image_url);
  const safeOriginalUrl = getSafeExternalUrl(data.original_url);
  const relTime = formatRelativeTime(data.published_at);

  return (
    <article className="mx-auto max-w-[720px] space-y-8 pb-8">
      <Link
        href="/news"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary transition hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zum News-Hub
      </Link>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="rounded-md bg-brand-soft px-2.5 py-0.5 font-medium text-brand">
            {data.category_label}
          </span>
          <span className="font-medium text-ink-secondary">{data.source}</span>
          {data.published_at && (
            <span className="text-ink-muted">
              · {formatTimestamp(data.published_at)}
              {relTime ? ` (${relTime})` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-ink-muted">
            · <Clock className="h-3.5 w-3.5" />
            {data.reading_time_minutes} Min. Lesezeit
          </span>
        </div>

        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {data.title}
        </h1>

        <p className="text-base leading-relaxed text-ink-secondary sm:text-lg">
          {data.summary}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${sentiment.className}`}
          >
            Sentiment: {sentiment.label} ({Math.round(data.sentiment_score)}/100)
          </span>
          {data.related_tickers.map((ticker) => (
            <Link
              key={ticker}
              href={`/stock/${encodeURIComponent(ticker)}`}
              className="rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs font-medium text-ink transition hover:border-brand hover:text-brand"
            >
              {ticker}
            </Link>
          ))}
        </div>
      </header>

      {safeHeroImage && !imageFailed && (
        <figure className="overflow-hidden rounded-2xl border border-line bg-elevated">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeHeroImage}
            alt={data.title}
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="aspect-[16/9] w-full object-cover"
          />
        </figure>
      )}

      {data.key_takeaways.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Auf einen Blick
          </h2>
          <ul className="mt-3 space-y-2">
            {data.key_takeaways.map((point, idx) => (
              <li
                key={idx}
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
        </section>
      )}

      <div className="space-y-7">
        {data.sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              {section.heading}
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              {section.content}
            </p>
          </section>
        ))}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <div className="text-xs text-ink-muted">
          Quelle: <span className="font-medium text-ink-secondary">{data.source}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {safeOriginalUrl && (
            <a
              id="original-article-link"
              href={safeOriginalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Originalartikel öffnen
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <Link
            href="/news"
            className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:border-line-strong hover:bg-elevated"
          >
            Weitere News
          </Link>
        </div>
      </footer>
    </article>
  );
}
