"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Clock, ExternalLink } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { fetchNewsDetail } from "@/lib/api";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";
import { buildLocalizedNewsDetailEditorial } from "@/lib/localizedContent";
import { getSafeExternalUrl, getSafeImageUrl } from "@/lib/security";
import type { NewsDetailResponse, NewsLanguage, SentimentLabel } from "@/lib/types";
import { NewsDetailSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { interpolate } from "@/locales";

const SENTIMENT_STYLE: Record<SentimentLabel, string> = {
  positive:
    "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  neutral: "border-line-strong/80 bg-elevated text-ink-secondary",
  negative:
    "border-rose-600/30 bg-rose-500/12 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300",
};

const LANGUAGE_BADGE_STYLE: Record<NewsLanguage, string> = {
  de: "border-emerald-600/30 bg-emerald-500/10 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200",
  en: "border-sky-600/30 bg-sky-500/10 text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200",
  ru: "border-amber-600/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200",
};

export function NewsDetailView({ id }: { id: string }) {
  const { locale, t } = useTranslation();
  const [data, setData] = useState<NewsDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const unknownErrorRef = useRef(t.common.unknownError);
  useEffect(() => {
    unknownErrorRef.current = t.common.unknownError;
  }, [t.common.unknownError]);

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
      setError(err instanceof Error ? err : new Error(unknownErrorRef.current));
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
        setError(err instanceof Error ? err : new Error(unknownErrorRef.current));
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
        backLabel={t.common.backToNews}
      />
    );
  }

  if (!data) {
    return null;
  }

  const sentimentClass = SENTIMENT_STYLE[data.sentiment_label] || SENTIMENT_STYLE.neutral;
  const sentimentLabel = t.sentiment[data.sentiment_label] || t.sentiment.neutral;
  const safeHeroImage = getSafeImageUrl(data.image_url);
  const safeOriginalUrl = getSafeExternalUrl(data.original_url);
  const relTime = formatRelativeTime(data.published_at, locale);
  const lang: NewsLanguage = data.language ?? "en";
  const langStyle = LANGUAGE_BADGE_STYLE[lang] ?? LANGUAGE_BADGE_STYLE.en;
  const topics = data.topics ?? [];
  const categoryLabel = t.news.categories[data.category] ?? data.category_label;
  const editorial = buildLocalizedNewsDetailEditorial(data, locale, t);

  return (
    <article className="mx-auto max-w-[720px] space-y-8 pb-8">
      <Link
        href="/news"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary transition hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.news.detail.backToHub}
      </Link>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-bold uppercase ${langStyle}`}
          >
            {lang.toUpperCase()}
          </span>
          <span className="rounded-md bg-brand-soft px-2.5 py-0.5 font-medium text-brand">
            {categoryLabel}
          </span>
          <span className="font-medium text-ink-secondary">{data.source}</span>
          {data.published_at && (
            <span className="text-ink-muted tabular-nums">
              · {formatTimestamp(data.published_at, locale)}
              {relTime ? ` (${relTime})` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-ink-muted">
            · <Clock className="h-3.5 w-3.5" />
            {interpolate(t.news.detail.readingTime, { minutes: data.reading_time_minutes })}
          </span>
        </div>

        <h1
          lang={lang}
          className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl"
        >
          {data.title}
        </h1>

        <p lang={lang} className="text-base leading-relaxed text-ink-secondary sm:text-lg">
          {data.summary}
        </p>

        {topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {topics.map((topic) => (
              <span
                key={topic}
                className="rounded-md border border-line bg-elevated px-2.5 py-0.5 text-xs font-medium text-ink-secondary"
              >
                {t.news.topics[topic]?.label ?? topic}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${sentimentClass}`}
          >
            {t.news.detail.sentimentPrefix}: {sentimentLabel} ({Math.round(data.sentiment_score)}/100)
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

      {editorial.keyTakeaways.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {t.news.detail.atAGlance}
          </h2>
          <ul className="mt-3 space-y-2">
            {editorial.keyTakeaways.map((point, idx) => (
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
        {editorial.sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-ink">{section.heading}</h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              {section.content}
            </p>
          </section>
        ))}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <div className="text-xs text-ink-muted">
          {t.news.detail.sourcePrefix}:{" "}
          <span className="font-medium text-ink-secondary">{data.source}</span>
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
              {t.news.detail.openOriginal}
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <Link
            href="/news"
            className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:border-line-strong hover:bg-elevated"
          >
            {t.news.detail.moreNews}
          </Link>
        </div>
      </footer>
    </article>
  );
}
