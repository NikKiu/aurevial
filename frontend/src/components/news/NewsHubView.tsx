"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Globe,
  Lock,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sunrise,
} from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { DailyBriefingPlayer } from "@/components/news/DailyBriefingPlayer";
import {
  DailyBriefingView,
  type BriefingScope,
} from "@/components/news/DailyBriefingView";
import { useNewsPreferences } from "@/components/news/NewsPreferencesProvider";
import { NewsPreferencesDrawer } from "@/components/news/NewsPreferencesDrawer";
import { NewsHubSkeleton } from "@/components/ui/Skeletons";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { StateFeedback } from "@/components/ui/StateFeedback";
import { ApiError, FULL_NEWS_HUB_QUERY, fetchNewsHub, getCachedNewsHub } from "@/lib/api";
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

type FeedTab = "for_you" | "all" | "briefing";
type DiscoverLanguageFilter = "all" | NewsLanguage;
const MASONRY_PAGE_SIZE = 18;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const SENTIMENT_STYLE: Record<SentimentLabel, string> = {
  positive: "bg-positive-soft text-positive",
  neutral: "bg-elevated text-ink-secondary",
  negative: "bg-negative-soft text-negative",
};

const SENTIMENT_BAR: Record<SentimentLabel, string> = {
  positive: "bg-positive",
  neutral: "bg-line-strong",
  negative: "bg-negative",
};

const HERO_FALLBACK_GRADIENT: Record<SentimentLabel, string> = {
  positive:
    "bg-[radial-gradient(ellipse_at_top_left,rgba(166,124,30,0.18),transparent_62%),radial-gradient(ellipse_at_bottom_right,rgba(17,34,77,0.08),transparent_65%),linear-gradient(135deg,#F6F5F1_0%,#EEE9DC_100%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(212,175,55,0.2),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(33,63,124,0.16),transparent_65%),linear-gradient(135deg,#141A2B_0%,#0E1422_100%)]",
  neutral:
    "bg-[radial-gradient(ellipse_at_top_left,rgba(17,34,77,0.12),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(166,124,30,0.08),transparent_68%),linear-gradient(135deg,#F6F5F1_0%,#E8E9ED_100%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(33,63,124,0.2),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(212,175,55,0.08),transparent_65%),linear-gradient(135deg,#161D29_0%,#0F141B_100%)]",
  negative:
    "bg-[radial-gradient(ellipse_at_top_left,rgba(185,28,28,0.16),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(217,119,6,0.12),transparent_65%),linear-gradient(135deg,#FBF2F2_0%,#F3E8E8_100%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(251,113,133,0.18),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.12),transparent_65%),linear-gradient(135deg,#211519_0%,#12141A_100%)]",
};

const LANGUAGE_BADGE_STYLE: Record<NewsLanguage, string> = {
  de: "bg-brand-soft text-brand",
  en: "bg-sky-500/12 text-sky-900 dark:bg-sky-500/18 dark:text-sky-200",
  ru: "bg-amber-500/14 text-amber-900 dark:bg-amber-500/18 dark:text-amber-200",
};

function FeaturedHeroVisual({
  article,
  topStoryLabel,
  topicLabel,
}: {
  article: NewsArticleItem;
  topStoryLabel: string;
  topicLabel: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = getSafeImageUrl(article.image_url);
  const gradientClass =
    HERO_FALLBACK_GRADIENT[article.sentiment_label] || HERO_FALLBACK_GRADIENT.neutral;

  if (safeSrc && !failed) {
    return (
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-elevated lg:aspect-auto lg:h-full lg:min-h-[260px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeSrc}
          alt={article.title}
          loading="eager"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden rounded-xl p-6 lg:aspect-auto lg:h-full lg:min-h-[260px] ${gradientClass}`}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-surface/85 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
          {topStoryLabel}
        </span>
        {topicLabel && (
          <span className="rounded-full bg-surface/70 px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
            {topicLabel}
          </span>
        )}
      </div>

      <div className="space-y-1">
        <p className="font-mono text-2xl font-bold tracking-tight text-ink/80 sm:text-3xl">
          {(article.related_tickers[0] || article.source || "MP").slice(0, 12).toUpperCase()}
        </p>
        <p className="truncate text-xs font-medium text-ink-secondary">{article.source}</p>
      </div>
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
  const [imgFailed, setImgFailed] = useState(false);
  const safeImageUrl = getSafeImageUrl(article.image_url);
  const hasImage = Boolean(safeImageUrl && !imgFailed);
  const sentimentClass = SENTIMENT_STYLE[article.sentiment_label] || SENTIMENT_STYLE.neutral;
  const sentimentBar = SENTIMENT_BAR[article.sentiment_label] || SENTIMENT_BAR.neutral;
  const sentimentLabel = t.sentiment[article.sentiment_label] || t.sentiment.neutral;
  const relTime = formatRelativeTime(article.published_at, locale);
  const lang: NewsLanguage = article.language ?? "en";
  const langClass = LANGUAGE_BADGE_STYLE[lang] ?? LANGUAGE_BADGE_STYLE.en;
  const topics = article.topics ?? [];
  const primaryTopicLabel = topics[0] ? t.news.topics[topics[0]]?.label ?? topics[0] : null;

  if (featured) {
    return (
      <SpotlightCard as="article" className="group overflow-hidden rounded-2xl">
        <div className={`h-0.5 w-full ${sentimentBar}`} aria-hidden="true" />
        <div className="grid h-full grid-cols-1 gap-2 p-4 sm:p-5 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-5">
            <FeaturedHeroVisual
              article={article}
              topStoryLabel={t.news.topStoryBadge}
              topicLabel={primaryTopicLabel}
            />
          </div>

          <div className="flex flex-col justify-between p-1 sm:p-2 lg:col-span-7">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">
                  {t.news.topStoryBadge}
                </span>
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-bold uppercase ${langClass}`}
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
                  className="text-xl font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand sm:text-2xl lg:text-[1.7rem]"
                >
                  {article.title}
                </h2>
              </Link>

              <p
                lang={lang}
                className="line-clamp-3 max-w-[65ch] text-sm leading-relaxed text-ink-secondary sm:text-[15px]"
              >
                {article.summary}
              </p>

              {topics.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {topics.slice(0, 3).map((topic) => (
                    <span
                      key={topic}
                      className="rounded-md bg-elevated px-2.5 py-0.5 text-xs font-medium text-ink-secondary"
                    >
                      {t.news.topics[topic]?.label ?? topic}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6">
              <div className="hairline-divider" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {article.related_tickers.slice(0, 4).map((ticker) => (
                    <Link
                      key={ticker}
                      href={`/stock/${encodeURIComponent(ticker)}`}
                      className={`rounded-md bg-elevated px-2 py-0.5 font-mono text-xs font-medium text-ink transition-colors duration-200 hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
                    >
                      {ticker}
                    </Link>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${sentimentClass}`}
                  >
                    {sentimentLabel}
                  </span>
                  <Link
                    href={`/news/${encodeURIComponent(article.id)}`}
                    className={`inline-flex items-center gap-1 rounded text-xs font-semibold text-brand transition-colors duration-200 hover:text-brand-hover ${FOCUS_RING}`}
                  >
                    {t.news.readArticle}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SpotlightCard>
    );
  }

  return (
    <SpotlightCard
      as="article"
      className="group mb-5 flex break-inside-avoid-column flex-col overflow-hidden rounded-2xl"
    >
      <div className={`h-[3px] w-full ${sentimentBar}`} aria-hidden="true" />
      {hasImage && safeImageUrl && (
        <div className="aspect-[16/10] w-full overflow-hidden bg-elevated">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeImageUrl}
            alt={article.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      )}

      <div className="flex flex-col p-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase ${langClass}`}
                aria-label={interpolate(t.news.languageBadgeAria, { lang: lang.toUpperCase() })}
              >
                {lang.toUpperCase()}
              </span>
              <span className="truncate font-medium text-ink-secondary">{article.source}</span>
              {relTime && <span className="shrink-0 text-ink-muted">· {relTime}</span>}
            </div>
          </div>

          <Link
            href={`/news/${encodeURIComponent(article.id)}`}
            className={`block rounded ${FOCUS_RING}`}
          >
            <h3
              lang={lang}
              className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand"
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
                  className="rounded bg-elevated px-2 py-0.5 text-[11px] font-medium text-ink-secondary"
                >
                  {t.news.topics[topic]?.label ?? topic}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4">
          <div className="hairline-divider" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex flex-wrap items-center gap-1">
              {article.related_tickers.slice(0, 3).map((ticker) => (
                <Link
                  key={ticker}
                  href={`/stock/${encodeURIComponent(ticker)}`}
                  className={`rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-200 hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
                >
                  {ticker}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${sentimentClass}`}
              >
                {sentimentLabel}
              </span>
              <Link
                href={`/news/${encodeURIComponent(article.id)}`}
                aria-label={`${t.news.readArticle}: ${article.title}`}
                className={`rounded text-xs font-semibold text-brand transition-colors duration-200 hover:text-brand-hover ${FOCUS_RING}`}
              >
                {t.news.readShort}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export function NewsHubView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const queryTab: FeedTab | null =
    tabParam === "briefing" || tabParam === "all" || tabParam === "for_you"
      ? tabParam
      : null;
  const queryKey = tabParam ?? "";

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

  const [tabChoiceState, setTabChoiceState] = useState<{
    queryKey: string;
    tab: FeedTab;
  } | null>(null);
  const [languageOverride, setLanguageOverride] = useState<{
    revision: number;
    value: DiscoverLanguageFilter;
  } | null>(null);
  const [briefingScopeOverride, setBriefingScopeOverride] = useState<{
    revision: number;
    value: BriefingScope;
  } | null>(null);
  const [discoverTopics, setDiscoverTopics] = useState<NewsTopic[]>([]);
  const [forYouLanguage, setForYouLanguage] = useState<DiscoverLanguageFilter>("all");
  const [forYouTopics, setForYouTopics] = useState<NewsTopic[]>([]);
  const [paginationState, setPaginationState] = useState<{ key: string; count: number }>({
    key: "",
    count: MASONRY_PAGE_SIZE,
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [feedData, setFeedData] = useState<NewsHubResponse | null>(null);
  const [feedError, setFeedError] = useState<Error | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const rawTab: FeedTab =
    tabChoiceState && tabChoiceState.queryKey === queryKey
      ? tabChoiceState.tab
      : queryTab ?? (user ? "for_you" : "all");
  const activeTab: FeedTab = rawTab === "for_you" && !user ? "all" : rawTab;

  const discoverLanguage: DiscoverLanguageFilter =
    languageOverride && languageOverride.revision === localeRevision
      ? languageOverride.value
      : locale;

  const effectiveBriefingScope: BriefingScope = (() => {
    if (briefingScopeOverride && briefingScopeOverride.revision === localeRevision) {
      if (briefingScopeOverride.value === "subscribed" && !user) {
        return locale;
      }
      return briefingScopeOverride.value;
    }
    return user ? "subscribed" : locale;
  })();

  const effectiveForYouLanguage: DiscoverLanguageFilter =
    forYouLanguage !== "all" && subscribedLanguages.includes(forYouLanguage)
      ? forYouLanguage
      : "all";
  const effectiveForYouTopics = useMemo<NewsTopic[]>(
    () => forYouTopics.filter((slug) => subscribedTopics.includes(slug)),
    [forYouTopics, subscribedTopics]
  );
  const hasActiveForYouFilter =
    effectiveForYouLanguage !== "all" || effectiveForYouTopics.length > 0;

  const cachedData = getCachedNewsHub(FULL_NEWS_HUB_QUERY);
  const data = feedData ?? cachedData;
  const error = feedError;
  const loading = !data && !error;

  const waitForPrefs =
    Boolean(user) &&
    prefsLoading &&
    (activeTab === "for_you" ||
      (activeTab === "briefing" && effectiveBriefingScope === "subscribed"));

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
        const normalized = err instanceof Error ? err : new ApiError("server_error", "unknown");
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
      const normalized = err instanceof Error ? err : new ApiError("server_error", "unknown");
      setFeedError(normalized);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const syncTabUrl = useCallback(
    (nextTab: FeedTab) => {
      if (nextTab === "briefing") {
        setTabChoiceState({ queryKey: "briefing", tab: "briefing" });
        router.replace("/news?tab=briefing", { scroll: false });
        return;
      }
      if (tabParam !== null) {
        setTabChoiceState({ queryKey: nextTab, tab: nextTab });
        router.replace(`/news?tab=${nextTab}`, { scroll: false });
        return;
      }
      setTabChoiceState({ queryKey: "", tab: nextTab });
    },
    [router, tabParam]
  );

  const handleSelectTab = (nextTab: FeedTab) => {
    if (nextTab === activeTab) return;
    if (nextTab === "briefing") {
      syncTabUrl("briefing");
      return;
    }
    if (nextTab === "for_you") {
      if (!user) return;
      if (activeTab === "all") {
        setForYouLanguage(
          discoverLanguage !== "all" && subscribedLanguages.includes(discoverLanguage)
            ? discoverLanguage
            : "all"
        );
        setForYouTopics(discoverTopics.filter((slug) => subscribedTopics.includes(slug)));
      }
      syncTabUrl("for_you");
      return;
    }
    if (activeTab === "for_you") {
      setLanguageOverride({ revision: localeRevision, value: effectiveForYouLanguage });
      setDiscoverTopics(effectiveForYouTopics);
    }
    syncTabUrl("all");
  };

  const handleSelectSectorFromBriefing = (topic: NewsTopic) => {
    if (
      user &&
      effectiveBriefingScope === "subscribed" &&
      subscribedTopics.includes(topic)
    ) {
      setForYouLanguage("all");
      setForYouTopics([topic]);
      syncTabUrl("for_you");
      return;
    }
    const nextLang: DiscoverLanguageFilter =
      effectiveBriefingScope === "subscribed" || effectiveBriefingScope === "all"
        ? "all"
        : effectiveBriefingScope;
    setLanguageOverride({ revision: localeRevision, value: nextLang });
    setDiscoverTopics([topic]);
    syncTabUrl("all");
  };

  const toggleForYouLanguage = (code: NewsLanguage) => {
    setForYouLanguage((prev) => (prev === code ? "all" : code));
  };

  const toggleForYouTopic = (slug: NewsTopic) => {
    setForYouTopics((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const resetForYouFilters = () => {
    setForYouLanguage("all");
    setForYouTopics([]);
  };

  const toggleDiscoverTopic = (slug: NewsTopic) => {
    setDiscoverTopics((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const { forYouLangCounts, forYouTopicCounts } = useMemo(() => {
    const langMap: Partial<Record<NewsLanguage, number>> = {};
    const topicMap: Partial<Record<NewsTopic, number>> = {};
    if (!data) {
      return { forYouLangCounts: langMap, forYouTopicCounts: topicMap };
    }
    const subLangSet = new Set<NewsLanguage>(subscribedLanguages);
    const subTopicSet = new Set<NewsTopic>(subscribedTopics);
    for (const article of data.items) {
      const articleLang: NewsLanguage = article.language ?? "en";
      const articleTopics = article.topics ?? [];
      const matchesSubLang = subLangSet.size === 0 || subLangSet.has(articleLang);
      const matchesSubTopic =
        subTopicSet.size === 0 || articleTopics.some((topic) => subTopicSet.has(topic));

      if (matchesSubTopic && matchesSubLang) {
        langMap[articleLang] = (langMap[articleLang] ?? 0) + 1;
      }
      if (matchesSubLang && matchesSubTopic) {
        for (const topic of articleTopics) {
          if (subTopicSet.has(topic)) {
            topicMap[topic] = (topicMap[topic] ?? 0) + 1;
          }
        }
      }
    }
    return { forYouLangCounts: langMap, forYouTopicCounts: topicMap };
  }, [data, subscribedLanguages, subscribedTopics]);

  const filteredItems = useMemo<NewsArticleItem[]>(() => {
    if (!data) return [];
    const activeLangs: NewsLanguage[] =
      activeTab === "for_you" && user
        ? effectiveForYouLanguage === "all"
          ? subscribedLanguages
          : [effectiveForYouLanguage]
        : discoverLanguage === "all"
        ? []
        : [discoverLanguage];
    const activeTopics: NewsTopic[] =
      activeTab === "for_you" && user
        ? effectiveForYouTopics.length > 0
          ? effectiveForYouTopics
          : subscribedTopics
        : discoverTopics;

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
    effectiveForYouLanguage,
    effectiveForYouTopics,
    discoverLanguage,
    discoverTopics,
  ]);

  const langCounts = data?.counts_by_language;
  const topicCounts = data?.counts_by_topic;
  const featuredArticle = filteredItems[0] ?? null;
  const masonryArticles = filteredItems.slice(1);
  const transitionKey =
    activeTab === "for_you"
      ? `for_you-${effectiveForYouLanguage}-${effectiveForYouTopics.join(",")}-${subscribedLanguages.join(",")}-${subscribedTopics.join(",")}`
      : activeTab === "all"
      ? `all-${discoverLanguage}-${discoverTopics.join(",")}`
      : `briefing-${effectiveBriefingScope}`;

  const visibleMasonryCount =
    paginationState.key === transitionKey
      ? paginationState.count
      : MASONRY_PAGE_SIZE;
  const visibleMasonryArticles = masonryArticles.slice(0, visibleMasonryCount);
  const remainingMasonryCount = Math.max(
    0,
    masonryArticles.length - visibleMasonryArticles.length
  );
  const nextBatchCount = Math.min(MASONRY_PAGE_SIZE, remainingMasonryCount);
  const shownTotalCount =
    (featuredArticle ? 1 : 0) + visibleMasonryArticles.length;
  const progressPct =
    filteredItems.length > 0
      ? Math.min(100, Math.round((shownTotalCount / filteredItems.length) * 100))
      : 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {t.news.title}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">{t.news.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && (
            <span className="font-mono text-xs text-ink-muted tabular-nums">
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
              className={`inline-flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand transition hover:bg-brand/15 ${FOCUS_RING}`}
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
            className={`editorial-surface inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-elevated disabled:opacity-50 ${FOCUS_RING}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {/* Primary Tabs + inline guest pill */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 pb-3"
        role="tablist"
        aria-label={t.news.tabListAria}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-elevated/85 p-1">
            <button
              id="news-tab-for-you"
              type="button"
              role="tab"
              aria-selected={activeTab === "for_you"}
              disabled={!user}
              onClick={() => handleSelectTab("for_you")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${FOCUS_RING} ${
                activeTab === "for_you"
                  ? "bg-surface text-brand shadow-xs"
                  : !user
                  ? "cursor-not-allowed text-ink-muted"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {user ? (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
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
              onClick={() => handleSelectTab("all")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${FOCUS_RING} ${
                activeTab === "all"
                  ? "bg-surface text-brand shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.news.tabDiscover}</span>
              {data && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                    activeTab === "all"
                      ? "bg-brand-soft text-brand"
                      : "bg-canvas/70 text-ink-muted"
                  }`}
                >
                  {data.total_count}
                </span>
              )}
            </button>

            <button
              id="news-tab-briefing"
              type="button"
              role="tab"
              aria-selected={activeTab === "briefing"}
              onClick={() => handleSelectTab("briefing")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${FOCUS_RING} ${
                activeTab === "briefing"
                  ? "bg-surface text-gold-text shadow-xs ring-1 ring-gold/30"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Sunrise
                className={`h-3.5 w-3.5 ${
                  activeTab === "briefing" ? "text-gold-text" : "text-gold"
                }`}
                aria-hidden="true"
              />
              <span>{t.news.tabBriefing}</span>
            </button>
          </div>

          {!authLoading && !user && (
            <Link
              href="/login"
              className={`inline-flex items-center gap-1.5 rounded-full bg-elevated/90 px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
            >
              <span>{t.news.guestPillCta}</span>
              <span className="font-semibold text-brand">{t.news.guestSignIn} →</span>
            </Link>
          )}
        </div>

        {data?.active_sources && data.active_sources.length > 0 && (
          <p className="text-xs text-ink-muted">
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
          className="flex items-center justify-between gap-3 rounded-xl bg-positive-soft px-4 py-2.5 text-xs font-medium text-positive"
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
          className="flex items-center justify-between gap-3 rounded-xl bg-negative-soft px-4 py-2.5 text-xs font-medium text-negative"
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

      {/* Wrapping news filter bar */}
      {activeTab === "briefing" ? null : activeTab === "for_you" && user ? (
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={t.news.scopedFilterAria}
        >
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs font-semibold text-ink">
              {t.news.yourSubscriptions}
            </span>

            {/* Scoped language quick-filter */}
            <div
              className="inline-flex shrink-0 items-center rounded-xl bg-elevated/85 p-1"
              role="group"
              aria-label={t.news.languageFilterLabel}
            >
              <button
                id="for-you-lang-all"
                type="button"
                aria-pressed={effectiveForYouLanguage === "all"}
                onClick={() => setForYouLanguage("all")}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${FOCUS_RING} ${
                  effectiveForYouLanguage === "all"
                    ? "bg-brand text-brand-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {t.common.all}
              </button>
              {subscribedLanguages.map((code) => {
                const active = effectiveForYouLanguage === code;
                const count = forYouLangCounts[code];
                return (
                  <button
                    key={code}
                    id={`for-you-lang-${code}`}
                    type="button"
                    aria-pressed={active}
                    title={
                      count !== undefined
                        ? `${t.news.languageNames[code]} (${count})`
                        : t.news.languageNames[code]
                    }
                    onClick={() => toggleForYouLanguage(code)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-bold whitespace-nowrap transition ${FOCUS_RING} ${
                      active
                        ? "bg-brand text-brand-ink shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    <span>{code.toUpperCase()}</span>
                    {data && (
                      <span
                        className={`text-[10px] font-medium tabular-nums ${
                          active ? "text-brand-ink/80" : "text-ink-muted"
                        }`}
                      >
                        {count ?? 0}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />

            {/* Scoped subtopic quick-filters */}
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label={t.news.topicFilterLabel}
            >
              <button
                id="for-you-topic-all"
                type="button"
                aria-pressed={effectiveForYouTopics.length === 0}
                onClick={() => setForYouTopics([])}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${FOCUS_RING} ${
                  effectiveForYouTopics.length === 0
                    ? "bg-brand text-brand-ink shadow-xs"
                    : "editorial-surface text-ink-secondary hover:bg-elevated hover:text-ink"
                }`}
              >
                {t.news.allTopics}
              </button>
              {subscribedTopics.map((topic) => {
                const active = effectiveForYouTopics.includes(topic);
                const count = forYouTopicCounts[topic];
                return (
                  <button
                    key={topic}
                    id={`for-you-topic-${topic}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleForYouTopic(topic)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${FOCUS_RING} ${
                      active
                        ? "bg-brand text-brand-ink shadow-xs"
                        : "editorial-surface text-ink-secondary hover:bg-elevated hover:text-ink"
                    }`}
                  >
                    <span>{t.news.topics[topic]?.label ?? topic}</span>
                    {data && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? "text-brand-ink/80" : "text-ink-muted"
                        }`}
                      >
                        {count ?? 0}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            {hasActiveForYouFilter && (
              <>
                {data && (
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-brand tabular-nums">
                    {interpolate(t.news.filteredArticlesCount, { count: filteredItems.length })}
                  </span>
                )}
                <button
                  id="for-you-reset-filters"
                  type="button"
                  onClick={resetForYouFilters}
                  className={`inline-flex items-center gap-1 rounded-lg bg-elevated px-2.5 py-1 text-xs font-medium text-ink-secondary transition hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{t.news.resetFilters}</span>
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={t.news.editSubscriptionsAria}
              onClick={() => {
                clearFeedback();
                setDrawerOpen(true);
              }}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand transition hover:bg-brand-soft ${FOCUS_RING}`}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>{t.common.edit}</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={t.news.topicFilterLabel}
        >
          {/* Compact language segment control */}
          <div
            className="inline-flex shrink-0 items-center rounded-xl bg-elevated/85 p-1"
            role="group"
            aria-label={t.news.languageFilterLabel}
          >
            <button
              type="button"
              onClick={() => setLanguageOverride({ revision: localeRevision, value: "all" })}
              aria-pressed={discoverLanguage === "all"}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${FOCUS_RING} ${
                discoverLanguage === "all"
                  ? "bg-surface text-brand shadow-xs"
                  : "text-ink-secondary hover:text-ink"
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
                  title={
                    count !== undefined
                      ? `${t.news.languageNames[lang.code]} (${count})`
                      : t.news.languageNames[lang.code]
                  }
                  onClick={() =>
                    setLanguageOverride({
                      revision: localeRevision,
                      value: active ? "all" : lang.code,
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-bold whitespace-nowrap transition ${FOCUS_RING} ${
                    active
                      ? "bg-surface text-brand shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  <span>{lang.badge}</span>
                </button>
              );
            })}
          </div>

          <span className="h-5 w-px shrink-0 bg-line" aria-hidden="true" />

          {/* Wrapping topic pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiscoverTopics([])}
              aria-pressed={discoverTopics.length === 0}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${FOCUS_RING} ${
                discoverTopics.length === 0
                  ? "bg-brand text-brand-ink shadow-xs"
                  : "editorial-surface text-ink-secondary hover:bg-elevated hover:text-ink"
              }`}
            >
              {t.news.allTopics}
            </button>
            {NEWS_TOPICS.map((topic) => {
              const active = discoverTopics.includes(topic.slug);
              const count = topicCounts?.[topic.slug];
              return (
                <button
                  key={topic.slug}
                  id={`filter-topic-${topic.slug}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDiscoverTopic(topic.slug)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${FOCUS_RING} ${
                    active
                      ? "bg-brand text-brand-ink shadow-xs"
                      : "editorial-surface text-ink-secondary hover:bg-elevated hover:text-ink"
                  }`}
                >
                  <span>{t.news.topics[topic.slug].label}</span>
                  {count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? "text-brand-ink/80" : "text-ink-muted"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "briefing" && <DailyBriefingPlayer />}

      {/* Results grid / Daily Briefing */}
      {loading || waitForPrefs ? (
        <NewsHubSkeleton />
      ) : error && !data ? (
        <StateFeedback error={error} onRetry={() => void handleRefresh()} />
      ) : data ? (
        activeTab === "briefing" ? (
          <DailyBriefingView
            articles={data.items}
            updatedAt={data.updated_at}
            isAuthenticated={Boolean(user)}
            subscribedLanguages={subscribedLanguages}
            scope={effectiveBriefingScope}
            onScopeChange={(nextScope) =>
              setBriefingScopeOverride({
                revision: localeRevision,
                value: nextScope,
              })
            }
            onSelectSector={handleSelectSectorFromBriefing}
          />
        ) : filteredItems.length === 0 ? (
          <div className="editorial-surface rounded-2xl p-10 text-center">
            <p className="text-sm text-ink-secondary">{t.news.emptyFiltered}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {activeTab === "for_you" && user ? (
                <>
                  {hasActiveForYouFilter && (
                    <button
                      type="button"
                      onClick={resetForYouFilters}
                      className={`rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-ink transition hover:bg-brand-hover ${FOCUS_RING}`}
                    >
                      {t.news.resetFilters}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setDrawerOpen(true);
                    }}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${FOCUS_RING} ${
                      hasActiveForYouFilter
                        ? "bg-elevated text-ink hover:bg-brand-soft hover:text-brand"
                        : "bg-brand text-brand-ink hover:bg-brand-hover"
                    }`}
                  >
                    {t.news.customizeFeed}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLanguageOverride({ revision: localeRevision, value: "all" });
                    setDiscoverTopics([]);
                  }}
                  className={`rounded-xl bg-elevated px-4 py-2 text-xs font-semibold text-ink transition hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
                >
                  {t.news.resetFilters}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSelectTab("all")}
                className={`rounded-xl px-4 py-2 text-xs font-medium text-ink-secondary transition hover:bg-elevated hover:text-ink ${FOCUS_RING}`}
              >
                {t.news.viewAllNews}
              </button>
            </div>
          </div>
        ) : (
          <div key={transitionKey} className="editorial-fade-in space-y-5">
            {featuredArticle && <ArticleCard article={featuredArticle} featured />}
            {visibleMasonryArticles.length > 0 && (
              <div className="columns-1 gap-5 space-y-5 md:columns-2 lg:columns-3">
                {visibleMasonryArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}

            {remainingMasonryCount > 0 ? (
              <div className="flex flex-col items-center gap-3 pt-4 pb-2">
                <div className="flex w-full max-w-xs flex-col items-center gap-2">
                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                    {interpolate(t.news.showingProgress, {
                      shown: shownTotalCount,
                      total: filteredItems.length,
                    })}
                  </p>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand to-gold transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <button
                  id="news-load-more"
                  type="button"
                  onClick={() =>
                    setPaginationState({
                      key: transitionKey,
                      count: visibleMasonryCount + MASONRY_PAGE_SIZE,
                    })
                  }
                  className={`editorial-surface editorial-surface-interactive inline-flex items-center gap-2 rounded-full border-gold/30 px-6 py-2.5 text-sm font-semibold text-ink transition hover:border-gold/55 hover:text-brand ${FOCUS_RING}`}
                >
                  <span>
                    {remainingMasonryCount > nextBatchCount
                      ? interpolate(t.news.loadMoreButton, {
                          next: nextBatchCount,
                          remaining: remainingMasonryCount,
                        })
                      : interpolate(t.news.loadMoreRemaining, {
                          remaining: remainingMasonryCount,
                        })}
                  </span>
                  <ChevronDown className="h-4 w-4 text-gold-text" aria-hidden="true" />
                </button>
              </div>
            ) : masonryArticles.length > MASONRY_PAGE_SIZE ? (
              <p className="pt-4 pb-2 text-center font-mono text-xs text-ink-muted tabular-nums">
                {interpolate(t.news.allArticlesLoaded, {
                  total: filteredItems.length,
                })}
              </p>
            ) : null}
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
