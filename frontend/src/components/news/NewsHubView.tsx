"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Globe,
  Lock,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { useNewsPreferences } from "@/components/news/NewsPreferencesProvider";
import { NewsPreferencesDrawer } from "@/components/news/NewsPreferencesDrawer";
import { NewsHubSkeleton } from "@/components/ui/Skeletons";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { FULL_NEWS_HUB_QUERY, fetchNewsHub, getCachedNewsHub } from "@/lib/api";
import { formatRelativeTime, formatTimestamp } from "@/lib/format";
import { NEWS_LANGUAGES, NEWS_TOPICS } from "@/lib/newsConfig";
import { getSafeImageUrl } from "@/lib/security";
import type {
  NewsArticleItem,
  NewsHubResponse,
  NewsLanguage,
  NewsTopic,
  SentimentLabel,
} from "@/lib/types";
import { interpolate } from "@/locales";

type FeedTab = "for_you" | "all";
type DiscoverLanguageFilter = "all" | NewsLanguage;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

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
        featured
          ? "aspect-[16/9] w-full rounded-xl lg:aspect-auto lg:h-full"
          : "aspect-[16/10] w-full rounded-t-xl"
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

function ArticleCard({
  article,
  featured = false,
}: {
  article: NewsArticleItem;
  featured?: boolean;
}) {
  const { locale, t } = useTranslation();
  const sentimentClass = SENTIMENT_STYLE[article.sentiment_label] || SENTIMENT_STYLE.neutral;
  const sentimentLabel = t.sentiment[article.sentiment_label] || t.sentiment.neutral;
  const relTime = formatRelativeTime(article.published_at, locale);
  const hasImage = Boolean(getSafeImageUrl(article.image_url));
  const lang: NewsLanguage = article.language ?? "en";
  const langClass = LANGUAGE_BADGE_STYLE[lang] ?? LANGUAGE_BADGE_STYLE.en;
  const topics = article.topics ?? [];

  if (featured) {
    return (
      <article className="group overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-brand/50 hover:shadow-sm lg:col-span-2">
        <div className={`grid h-full grid-cols-1 ${hasImage ? "lg:grid-cols-12" : ""}`}>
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
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-bold uppercase ${langClass}`}
                  aria-label={interpolate(t.news.languageBadgeAria, { lang: lang.toUpperCase() })}
                >
                  {lang.toUpperCase()}
                </span>
                <span className="font-medium text-ink-secondary">{article.source}</span>
                {relTime && <span className="text-ink-muted">· {relTime}</span>}
              </div>

              <Link
                href={`/news/${encodeURIComponent(article.id)}`}
                className={`block rounded ${FOCUS_RING}`}
              >
                <h2
                  lang={lang}
                  className="text-xl font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand sm:text-2xl"
                >
                  {article.title}
                </h2>
              </Link>

              <p
                lang={lang}
                className="line-clamp-3 text-sm leading-relaxed text-ink-secondary"
              >
                {article.summary}
              </p>

              {topics.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {topics.slice(0, 3).map((topic) => (
                    <span
                      key={topic}
                      className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand"
                    >
                      {t.news.topics[topic]?.label ?? topic}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {article.related_tickers.slice(0, 4).map((ticker) => (
                  <Link
                    key={ticker}
                    href={`/stock/${encodeURIComponent(ticker)}`}
                    className={`rounded-md border border-line bg-canvas px-2 py-0.5 font-mono text-xs font-medium text-ink transition hover:border-brand hover:text-brand ${FOCUS_RING}`}
                  >
                    {ticker}
                  </Link>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${sentimentClass}`}
                >
                  {sentimentLabel}
                </span>
                <Link
                  href={`/news/${encodeURIComponent(article.id)}`}
                  className={`inline-flex items-center gap-1 rounded text-xs font-semibold text-brand transition hover:text-brand-hover ${FOCUS_RING}`}
                >
                  {t.news.readArticle}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
            <span
              className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-xs font-bold uppercase ${langClass}`}
              aria-label={interpolate(t.news.languageBadgeAria, { lang: lang.toUpperCase() })}
            >
              {lang.toUpperCase()}
            </span>
            <span className="truncate font-medium text-ink-secondary">{article.source}</span>
            {relTime && <span className="text-ink-muted">· {relTime}</span>}
          </div>

          <Link
            href={`/news/${encodeURIComponent(article.id)}`}
            className={`block rounded ${FOCUS_RING}`}
          >
            <h3
              lang={lang}
              className="line-clamp-3 text-base font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand"
            >
              {article.title}
            </h3>
          </Link>

          <p
            lang={lang}
            className="line-clamp-3 text-xs leading-relaxed text-ink-secondary sm:text-sm"
          >
            {article.summary}
          </p>

          {topics.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {topics.slice(0, 2).map((topic) => (
                <span
                  key={topic}
                  className="rounded bg-elevated px-2 py-0.5 text-xs font-medium text-ink-secondary"
                >
                  {t.news.topics[topic]?.label ?? topic}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1">
          {article.related_tickers.slice(0, 3).map((ticker) => (
            <Link
              key={ticker}
              href={`/stock/${encodeURIComponent(ticker)}`}
              className={`rounded bg-elevated px-1.5 py-0.5 font-mono text-xs font-medium text-ink-secondary transition hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
            >
              {ticker}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${sentimentClass}`}
          >
            {sentimentLabel}
          </span>
          <Link
            href={`/news/${encodeURIComponent(article.id)}`}
            aria-label={`${t.news.readArticle}: ${article.title}`}
            className={`rounded text-xs font-semibold text-brand transition hover:text-brand-hover ${FOCUS_RING}`}
          >
            {t.news.readShort}
          </Link>
        </div>
      </div>
    </article>
  );
}

export function NewsHubView() {
  const { user, loading: authLoading } = useAuth();
  const { locale, localeRevision, t } = useTranslation();
  const {
    topics: subscribedTopics,
    languages: subscribedLanguages,
    loading: prefsLoading,
    saving: prefsSaving,
    error: prefsError,
    saveMessage: prefsSaveMessage,
    savePreferences,
    clearFeedback,
  } = useNewsPreferences();

  const [tabChoice, setTabChoice] = useState<FeedTab | null>(null);
  const [languageOverride, setLanguageOverride] = useState<{
    revision: number;
    value: DiscoverLanguageFilter;
  } | null>(null);
  const [selectedTopics, setSelectedTopics] = useState<NewsTopic[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [feedData, setFeedData] = useState<NewsHubResponse | null>(null);
  const [feedError, setFeedError] = useState<Error | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const unknownErrorRef = useRef(t.common.unknownError);
  useEffect(() => {
    unknownErrorRef.current = t.common.unknownError;
  }, [t.common.unknownError]);

  const activeTab: FeedTab =
    tabChoice === "for_you" && !user ? "all" : tabChoice ?? (user ? "for_you" : "all");

  const discoverLanguage: DiscoverLanguageFilter =
    languageOverride && languageOverride.revision === localeRevision
      ? languageOverride.value
      : locale;

  const cachedData = getCachedNewsHub(FULL_NEWS_HUB_QUERY);
  const data = feedData ?? cachedData;
  const error = feedError;
  const loading = !data && !error;

  const waitForPrefs = activeTab === "for_you" && Boolean(user) && prefsLoading;

  useEffect(() => {
    if (authLoading) return;

    const controller = new AbortController();
    let active = true;

    fetchNewsHub(FULL_NEWS_HUB_QUERY, controller.signal)
      .then((res) => {
        if (!active) return;
        setFeedData(res);
        setFeedError(null);
      })
      .catch((err: unknown) => {
        if (!active || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        const normalized = err instanceof Error ? err : new Error(unknownErrorRef.current);
        setFeedError(normalized);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [authLoading]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetchNewsHub({ ...FULL_NEWS_HUB_QUERY, bypassCache: true });
      setFeedData(res);
      setFeedError(null);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      const normalized = err instanceof Error ? err : new Error(unknownErrorRef.current);
      setFeedError(normalized);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const filteredItems = useMemo<NewsArticleItem[]>(() => {
    if (!data) return [];
    const activeLangs: NewsLanguage[] =
      activeTab === "for_you" && user
        ? subscribedLanguages
        : discoverLanguage === "all"
        ? []
        : [discoverLanguage];
    const activeTopics: NewsTopic[] =
      activeTab === "for_you" && user ? subscribedTopics : selectedTopics;

    const langSet = activeLangs.length > 0 ? new Set<NewsLanguage>(activeLangs) : null;
    const topicSet = activeTopics.length > 0 ? new Set<NewsTopic>(activeTopics) : null;

    return data.items.filter((article) => {
      const articleLang: NewsLanguage = article.language ?? "en";
      if (langSet && !langSet.has(articleLang)) return false;
      if (topicSet) {
        const articleTopics = article.topics ?? [];
        if (!articleTopics.some((topic) => topicSet.has(topic))) return false;
      }
      return true;
    });
  }, [
    data,
    activeTab,
    user,
    subscribedLanguages,
    subscribedTopics,
    discoverLanguage,
    selectedTopics,
  ]);

  const toggleDiscoverTopic = (slug: NewsTopic) => {
    setSelectedTopics((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const langCounts = data?.counts_by_language;
  const topicCounts = data?.counts_by_topic;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.news.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t.news.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && (
            <span className="font-mono text-xs text-ink-secondary tabular-nums">
              {t.common.asOf}: {formatTimestamp(data.updated_at, locale)}
            </span>
          )}
          {user && (
            <button
              id="open-news-preferences"
              type="button"
              onClick={() => {
                clearFeedback();
                setDrawerOpen(true);
              }}
              className={`inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15 ${FOCUS_RING}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              {t.news.customizeFeed}
            </button>
          )}
          <button
            id="refresh-news-hub"
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className={`inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-elevated disabled:opacity-50 ${FOCUS_RING}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {/* Primary Tabs: For You / Discover */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3"
        role="tablist"
        aria-label={t.news.tabListAria}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="news-tab-for-you"
            type="button"
            role="tab"
            aria-selected={activeTab === "for_you"}
            disabled={!user}
            onClick={() => setTabChoice("for_you")}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition ${FOCUS_RING} ${
              activeTab === "for_you"
                ? "border-brand/50 bg-brand-soft text-brand"
                : !user
                ? "cursor-not-allowed border-line bg-surface/60 text-ink-muted"
                : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
            }`}
          >
            {user ? (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{t.news.tabForYou}</span>
          </button>

          <button
            id="news-tab-all"
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            onClick={() => setTabChoice("all")}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition ${FOCUS_RING} ${
              activeTab === "all"
                ? "border-brand/50 bg-brand-soft text-brand"
                : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
            }`}
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{t.news.tabDiscover}</span>
            {data && (
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-xs tabular-nums ${
                  activeTab === "all"
                    ? "bg-brand/15 text-brand"
                    : "bg-elevated text-ink-secondary"
                }`}
              >
                {data.total_count}
              </span>
            )}
          </button>
        </div>

        {data?.active_sources && data.active_sources.length > 0 && (
          <p className="text-xs text-ink-secondary">
            {interpolate(t.news.sourcesStatus, {
              sources: data.active_sources.length,
              count: data.total_count,
            })}
          </p>
        )}
      </div>

      {/* Feedback messages */}
      {prefsSaveMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200"
        >
          <span>{prefsSaveMessage}</span>
          <button
            type="button"
            onClick={clearFeedback}
            className={`rounded font-semibold underline ${FOCUS_RING}`}
          >
            {t.common.close}
          </button>
        </div>
      )}

      {prefsError && !drawerOpen && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-300"
        >
          <span>{prefsError}</span>
          <button
            type="button"
            onClick={clearFeedback}
            className={`rounded font-semibold underline ${FOCUS_RING}`}
          >
            {t.common.close}
          </button>
        </div>
      )}

      {/* Logged-out banner */}
      {!authLoading && !user && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line-strong/80 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-secondary">{t.news.guestBanner}</p>
          <Link
            href="/login"
            className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 ${FOCUS_RING}`}
          >
            {t.news.guestSignIn}
          </Link>
        </div>
      )}

      {/* Tab-specific controls */}
      {activeTab === "for_you" && user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-ink">{t.news.yourSubscriptions}</span>
            {subscribedLanguages.map((code) => (
              <span
                key={code}
                className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-bold uppercase ${LANGUAGE_BADGE_STYLE[code]}`}
              >
                {code.toUpperCase()}
              </span>
            ))}
            <span className="text-line-strong" aria-hidden="true">
              |
            </span>
            {subscribedTopics.map((topic) => (
              <span
                key={topic}
                className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand"
              >
                {t.news.topics[topic]?.label ?? topic}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              clearFeedback();
              setDrawerOpen(true);
            }}
            className={`rounded text-xs font-semibold text-brand hover:underline ${FOCUS_RING}`}
          >
            {t.common.edit}
          </button>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-4">
          {/* Language filter chips */}
          <div className="flex flex-wrap items-center gap-2" aria-label={t.news.languageFilterLabel}>
            <span className="mr-1 text-xs font-semibold text-ink">
              {t.news.languageFilterLabel}
            </span>
            <button
              type="button"
              onClick={() => setLanguageOverride({ revision: localeRevision, value: "all" })}
              aria-pressed={discoverLanguage === "all"}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${FOCUS_RING} ${
                discoverLanguage === "all"
                  ? "border-brand/50 bg-brand-soft text-brand"
                  : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
              }`}
            >
              {t.common.all}
            </button>
            {NEWS_LANGUAGES.map((lang) => {
              const active = discoverLanguage === lang.code;
              const count = langCounts?.[lang.code];
              return (
                <button
                  key={lang.code}
                  id={`filter-lang-${lang.code}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setLanguageOverride({ revision: localeRevision, value: lang.code })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${FOCUS_RING} ${
                    active
                      ? "border-brand/50 bg-brand-soft text-brand"
                      : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <span className="font-mono font-bold">{lang.badge}</span>
                  <span>{t.news.languageNames[lang.code]}</span>
                  {count !== undefined && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Topic filter chips */}
          <div className="flex flex-wrap items-center gap-2" aria-label={t.news.topicFilterLabel}>
            <span className="mr-1 text-xs font-semibold text-ink">{t.news.topicFilterLabel}</span>
            <button
              type="button"
              onClick={() => setSelectedTopics([])}
              aria-pressed={selectedTopics.length === 0}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${FOCUS_RING} ${
                selectedTopics.length === 0
                  ? "border-brand/50 bg-brand-soft text-brand"
                  : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
              }`}
            >
              {t.news.allTopics}
            </button>
            {NEWS_TOPICS.map((topic) => {
              const active = selectedTopics.includes(topic.slug);
              const count = topicCounts?.[topic.slug];
              return (
                <button
                  key={topic.slug}
                  id={`filter-topic-${topic.slug}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDiscoverTopic(topic.slug)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${FOCUS_RING} ${
                    active
                      ? "border-brand/50 bg-brand-soft text-brand"
                      : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
                  }`}
                >
                  <span>{t.news.topics[topic.slug].label}</span>
                  {count !== undefined && (
                    <span className="font-mono text-xs text-ink-muted tabular-nums">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results grid */}
      {loading || waitForPrefs ? (
        <NewsHubSkeleton />
      ) : error && !data ? (
        <StateFeedback error={error} onRetry={() => void handleRefresh()} />
      ) : data ? (
        filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center">
            <p className="text-sm text-ink-secondary">{t.news.emptyFiltered}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {activeTab === "for_you" && user ? (
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setDrawerOpen(true);
                  }}
                  className={`rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 ${FOCUS_RING}`}
                >
                  {t.news.customizeFeed}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLanguageOverride({ revision: localeRevision, value: "all" });
                    setSelectedTopics([]);
                  }}
                  className={`rounded-xl border border-line-strong bg-canvas px-4 py-2 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand ${FOCUS_RING}`}
                >
                  {t.news.resetFilters}
                </button>
              )}
              <button
                type="button"
                onClick={() => setTabChoice("all")}
                className={`rounded-xl border border-line bg-surface px-4 py-2 text-xs font-medium text-ink-secondary transition hover:text-ink ${FOCUS_RING}`}
              >
                {t.news.viewAllNews}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((article, idx) => (
              <ArticleCard key={article.id} article={article} featured={idx === 0} />
            ))}
          </div>
        )
      ) : null}

      <NewsPreferencesDrawer
        open={drawerOpen}
        initialTopics={subscribedTopics}
        initialLanguages={subscribedLanguages}
        saving={prefsSaving}
        saveError={prefsError}
        onClose={() => setDrawerOpen(false)}
        onSave={savePreferences}
      />
    </div>
  );
}
