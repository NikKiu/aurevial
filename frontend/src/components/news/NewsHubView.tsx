"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, RefreshCw } from "lucide-react";

import { fetchNewsHub } from "@/lib/api";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";
import { getSafeImageUrl } from "@/lib/security";
import type { NewsArticleItem, NewsCategory, NewsHubResponse, SentimentLabel } from "@/lib/types";
import { NewsHubSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";

const CATEGORY_TABS: { key: NewsCategory; label: string; id: string }[] = [
  { key: "all", label: "Alle", id: "news-tab-all" },
  { key: "markets", label: "Märkte", id: "news-tab-markets" },
  { key: "companies", label: "Unternehmen", id: "news-tab-companies" },
  { key: "politics", label: "Politik & Wirtschaft", id: "news-tab-politics" },
];

const SENTIMENT_BADGE: Record<SentimentLabel, { label: string; className: string }> = {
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

function ArticleThumbnail({
  src,
  alt,
  featured = false,
}: {
  src: string | null | undefined;
  alt: string;
  featured?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = getSafeImageUrl(src);

  if (!safeSrc || failed) {
    return null;
  }

  return (
    <div
      className={`overflow-hidden bg-elevated ${
        featured ? "aspect-[16/9] w-full rounded-xl lg:aspect-auto lg:h-full" : "aspect-[16/10] w-full rounded-t-xl"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={safeSrc}
        alt={alt}
        loading={featured ? "eager" : "lazy"}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}

function ArticleCard({ article, featured = false }: { article: NewsArticleItem; featured?: boolean }) {
  const sentiment = SENTIMENT_BADGE[article.sentiment_label] || SENTIMENT_BADGE.neutral;
  const relTime = formatRelativeTime(article.published_at);
  const hasImage = Boolean(getSafeImageUrl(article.image_url));

  if (featured) {
    return (
      <article className="group overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-brand/50 hover:shadow-sm lg:col-span-2">
        <div
          className={`grid h-full grid-cols-1 ${
            hasImage ? "lg:grid-cols-12" : ""
          }`}
        >
          {hasImage && (
            <div className="p-4 pb-0 lg:col-span-5 lg:p-4 lg:pr-0">
              <ArticleThumbnail src={article.image_url} alt={article.title} featured />
            </div>
          )}

          <div
            className={`flex flex-col justify-between p-5 sm:p-6 ${
              hasImage ? "lg:col-span-7" : ""
            }`}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-brand-soft px-2 py-0.5 font-medium text-brand">
                  {article.category_label}
                </span>
                <span className="text-ink-secondary">{article.source}</span>
                {relTime && <span className="text-ink-muted">· {relTime}</span>}
              </div>

              <Link href={`/news/${encodeURIComponent(article.id)}`} className="block">
                <h2 className="text-xl font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand sm:text-2xl">
                  {article.title}
                </h2>
              </Link>

              <p className="line-clamp-3 text-sm leading-relaxed text-ink-secondary">
                {article.summary}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {article.related_tickers.slice(0, 4).map((ticker) => (
                  <Link
                    key={ticker}
                    href={`/stock/${encodeURIComponent(ticker)}`}
                    className="rounded-md border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] font-medium text-ink transition hover:border-brand hover:text-brand"
                  >
                    {ticker}
                  </Link>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${sentiment.className}`}
                >
                  {sentiment.label}
                </span>
                <Link
                  href={`/news/${encodeURIComponent(article.id)}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand transition hover:text-brand-hover"
                >
                  Beitrag lesen
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-brand/50 hover:shadow-sm">
      <div>
        <ArticleThumbnail src={article.image_url} alt={article.title} />

        <div className="space-y-2.5 p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-elevated px-2 py-0.5 font-medium text-ink-secondary">
              {article.category_label}
            </span>
            <span className="truncate text-ink-muted">{article.source}</span>
            {relTime && <span className="text-ink-muted">· {relTime}</span>}
          </div>

          <Link href={`/news/${encodeURIComponent(article.id)}`} className="block">
            <h3 className="line-clamp-3 text-base font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand">
              {article.title}
            </h3>
          </Link>

          <p className="line-clamp-3 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
            {article.summary}
          </p>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1">
          {article.related_tickers.slice(0, 3).map((ticker) => (
            <Link
              key={ticker}
              href={`/stock/${encodeURIComponent(ticker)}`}
              className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary transition hover:bg-brand-soft hover:text-brand"
            >
              {ticker}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${sentiment.className}`}
          >
            {sentiment.label}
          </span>
          <Link
            href={`/news/${encodeURIComponent(article.id)}`}
            aria-label={`Beitrag lesen: ${article.title}`}
            className="text-xs font-semibold text-brand transition hover:text-brand-hover"
          >
            Lesen →
          </Link>
        </div>
      </div>
    </article>
  );
}

export function NewsHubView() {
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>("all");
  const [data, setData] = useState<NewsHubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const loadNews = useCallback(async (category: NewsCategory, isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await fetchNewsHub(category);
      setData(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(err instanceof Error ? err : new Error("Unbekannter Fehler."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchNewsHub(selectedCategory, controller.signal)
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
  }, [selectedCategory]);

  const handleTabChange = (next: NewsCategory) => {
    if (next === selectedCategory) return;
    setLoading(true);
    setError(null);
    setSelectedCategory(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            News-Hub
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Kuratierte Markt-, Unternehmens- und Wirtschaftsnachrichten mit Einordnung und
            direkter Ticker-Verknüpfung.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-xs text-ink-muted">
              Aktualisiert: {formatTimestamp(data.updated_at)}
            </span>
          )}
          <button
            id="refresh-news-hub"
            type="button"
            disabled={loading || refreshing}
            onClick={() => void loadNews(selectedCategory, true)}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-elevated disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Aktualisieren
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="News-Kategorien">
        {CATEGORY_TABS.map((tab) => {
          const active = selectedCategory === tab.key;
          const count = data?.counts_by_category[tab.key];
          return (
            <button
              key={tab.key}
              id={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab.key)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                active
                  ? "border-brand/40 bg-brand-soft text-brand"
                  : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
              }`}
            >
              <span>{tab.label}</span>
              {count !== undefined && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                    active ? "bg-brand/15 text-brand" : "bg-elevated text-ink-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <NewsHubSkeleton />
      ) : error && !data ? (
        <StateFeedback error={error} onRetry={() => void loadNews(selectedCategory, false)} />
      ) : data ? (
        data.items.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center">
            <p className="text-sm text-ink-secondary">
              Für diese Kategorie wurden aktuell keine Artikel gefunden.
            </p>
            <button
              type="button"
              onClick={() => handleTabChange("all")}
              className="mt-4 rounded-lg border border-line px-4 py-2 text-xs font-medium text-ink transition hover:border-brand hover:text-brand"
            >
              Alle News anzeigen
            </button>
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 transition-opacity ${
              loading ? "opacity-70" : "opacity-100"
            }`}
          >
            {data.items.map((article, idx) => (
              <ArticleCard key={article.id} article={article} featured={idx === 0} />
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}
