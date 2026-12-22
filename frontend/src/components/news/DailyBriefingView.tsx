"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Layers,
  Moon,
  Sun,
  Sunrise,
} from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import {
  buildDailyBriefing,
  getBriefingPeriod,
  type BriefingFocusCard,
  type BriefingPeriod,
  type SectorPulseItem,
} from "@/lib/dailyBriefing";
import { formatRelativeTime } from "@/lib/format";
import { NEWS_LANGUAGES } from "@/lib/newsConfig";
import { getSafeExternalUrl, getSafeImageUrl } from "@/lib/security";
import type {
  NewsArticleItem,
  NewsLanguage,
  NewsTopic,
  SentimentLabel,
} from "@/lib/types";
import { getIntlLocale, interpolate } from "@/locales";

export type BriefingScope = "subscribed" | "all" | NewsLanguage;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const SENTIMENT_PILL_STYLE: Record<SentimentLabel, string> = {
  positive: "bg-positive-soft text-positive",
  neutral: "bg-elevated text-ink-secondary",
  negative: "bg-negative-soft text-negative",
};

const SENTIMENT_DOT_STYLE: Record<SentimentLabel, string> = {
  positive: "bg-positive",
  neutral: "bg-line-strong",
  negative: "bg-negative",
};

const LANGUAGE_BADGE_STYLE: Record<NewsLanguage, string> = {
  de: "bg-brand-soft text-brand",
  en: "bg-sky-500/12 text-sky-900 dark:bg-sky-500/18 dark:text-sky-200",
  ru: "bg-amber-500/14 text-amber-900 dark:bg-amber-500/18 dark:text-amber-200",
};

const PERIOD_ICON: Record<BriefingPeriod, typeof Sunrise> = {
  morning: Sunrise,
  midday: Sun,
  evening: Moon,
};

function getClientClockSnapshot(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}|${now.getHours()}`;
}

function getServerClockSnapshot(): string {
  return "";
}

function subscribeClock(onStoreChange: () => void): () => void {
  const timer = setInterval(onStoreChange, 60_000);
  return () => clearInterval(timer);
}

function parseClockSnapshot(snapshot: string, fallbackIso: string): {
  hour: number;
  date: Date;
} {
  if (snapshot) {
    const [datePart, hourPart] = snapshot.split("|");
    const [yearStr, monthStr, dayStr] = (datePart || "").split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const hour = Number(hourPart);
    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day) &&
      Number.isFinite(hour)
    ) {
      return { hour, date: new Date(year, month - 1, day, hour) };
    }
  }
  const fallback = new Date(fallbackIso);
  const safeDate = Number.isNaN(fallback.getTime()) ? new Date(0) : fallback;
  return { hour: safeDate.getHours(), date: safeDate };
}

function getBentoSpanClass(index: number, total: number): string {
  if (total === 6) {
    const map = [
      "lg:col-span-7",
      "lg:col-span-5",
      "lg:col-span-5",
      "lg:col-span-7",
      "lg:col-span-6",
      "lg:col-span-6",
    ];
    return map[index] ?? "lg:col-span-6";
  }
  if (total === 5) {
    const map = [
      "lg:col-span-7",
      "lg:col-span-5",
      "lg:col-span-4",
      "lg:col-span-4",
      "lg:col-span-4",
    ];
    return map[index] ?? "lg:col-span-4";
  }
  if (total === 4) {
    const map = [
      "lg:col-span-7",
      "lg:col-span-5",
      "lg:col-span-5",
      "lg:col-span-7",
    ];
    return map[index] ?? "lg:col-span-6";
  }
  if (total === 3) return "lg:col-span-4";
  if (total === 2) return "lg:col-span-6";
  return "lg:col-span-12";
}

function FocusCardMedia({
  article,
  className = "",
}: {
  article: NewsArticleItem;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = getSafeImageUrl(article.image_url);
  if (!safeSrc || failed) return null;

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-line/60 bg-elevated ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={safeSrc}
        alt={article.title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}

function FocusEventCard({
  card,
  index,
  total,
}: {
  card: BriefingFocusCard;
  index: number;
  total: number;
}) {
  const { locale, t } = useTranslation();
  const { lead, relatedArticles, sourceCount, topic } = card;
  const isHeroCard = index === 0 && total >= 4;
  const safeLeadImg = isHeroCard ? getSafeImageUrl(lead.image_url) : null;
  const safeOriginalUrl = getSafeExternalUrl(lead.original_url);
  const lang: NewsLanguage = lead.language ?? "en";
  const relTime = formatRelativeTime(lead.published_at, locale);
  const topicLabel = t.news.topics[topic]?.label ?? topic;
  const sentimentLabel = t.sentiment[lead.sentiment_label] || t.sentiment.neutral;
  const roundedScore = Math.round(
    Number.isFinite(lead.sentiment_score) ? lead.sentiment_score : 50
  );

  return (
    <SpotlightCard
      as="article"
      className={`group flex h-full flex-col overflow-hidden rounded-2xl ${getBentoSpanClass(
        index,
        total
      )}`}
    >
      <div
        className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold/65 to-transparent"
        aria-hidden="true"
      />

      <div className="flex h-full flex-col justify-between p-5 sm:p-6">
        <div className="space-y-4">
          {/* Card header: topic + language + sentiment */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full border border-gold/30 bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gold-text">
                {topicLabel}
              </span>
              <span
                className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  LANGUAGE_BADGE_STYLE[lang] ?? LANGUAGE_BADGE_STYLE.en
                }`}
                aria-label={interpolate(t.news.languageBadgeAria, {
                  lang: lang.toUpperCase(),
                })}
              >
                {lang.toUpperCase()}
              </span>
              {sourceCount > 1 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary tabular-nums">
                  <Layers className="h-2.5 w-2.5 text-gold-text" aria-hidden="true" />
                  {interpolate(t.news.briefing.sourcesCountBadge, {
                    count: sourceCount,
                  })}
                </span>
              )}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                SENTIMENT_PILL_STYLE[lead.sentiment_label] ||
                SENTIMENT_PILL_STYLE.neutral
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  SENTIMENT_DOT_STYLE[lead.sentiment_label] ||
                  SENTIMENT_DOT_STYLE.neutral
                }`}
                aria-hidden="true"
              />
              <span>{sentimentLabel}</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {roundedScore}
              </span>
            </span>
          </div>

          {/* Headline + summary (+ optional side visual on card 0) */}
          <div
            className={
              safeLeadImg
                ? "grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start"
                : "space-y-2.5"
            }
          >
            <div className={safeLeadImg ? "space-y-2.5 sm:col-span-7" : "space-y-2.5"}>
              <Link
                href={`/news/${encodeURIComponent(lead.id)}`}
                className={`block rounded ${FOCUS_RING}`}
              >
                <h3
                  lang={lang}
                  className={`font-semibold leading-snug tracking-tight text-ink transition group-hover:text-brand ${
                    isHeroCard ? "text-lg sm:text-xl" : "text-base sm:text-[17px]"
                  }`}
                >
                  {lead.title}
                </h3>
              </Link>

              <p
                lang={lang}
                className="line-clamp-3 text-sm leading-relaxed text-ink-secondary"
              >
                {lead.summary}
              </p>

              {lead.related_tickers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {lead.related_tickers.slice(0, 4).map((ticker) => (
                    <Link
                      key={ticker}
                      href={`/stock/${encodeURIComponent(ticker)}`}
                      className={`rounded-md bg-elevated px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary transition hover:bg-brand-soft hover:text-brand ${FOCUS_RING}`}
                    >
                      {ticker}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {safeLeadImg && (
              <FocusCardMedia
                article={lead}
                className="aspect-[16/10] w-full sm:col-span-5"
              />
            )}
          </div>

          {/* Related cross-source coverage */}
          {relatedArticles.length > 0 && (
            <div className="rounded-xl border border-line/60 bg-canvas/55 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                {t.news.briefing.relatedCoverageTitle}
              </p>
              <ul className="mt-2 space-y-1.5">
                {relatedArticles.map((rel) => {
                  const relSafeExternal = getSafeExternalUrl(rel.original_url);
                  const relLang: NewsLanguage = rel.language ?? "en";
                  return (
                    <li
                      key={rel.id}
                      className="flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/news/${encodeURIComponent(rel.id)}`}
                          lang={relLang}
                          className={`line-clamp-1 font-medium text-ink transition hover:text-brand ${FOCUS_RING}`}
                        >
                          {rel.title}
                        </Link>
                        <span className="text-[11px] text-ink-muted">
                          {rel.source}
                        </span>
                      </div>
                      {relSafeExternal && (
                        <a
                          href={relSafeExternal}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${t.news.briefing.openOriginalSource}: ${rel.source}`}
                          className={`mt-0.5 shrink-0 rounded p-1 text-ink-muted transition hover:bg-elevated hover:text-brand ${FOCUS_RING}`}
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Footer: source, time, editorial & original links */}
        <div className="mt-5">
          <div className="hairline-divider" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 text-xs">
            <div className="flex min-w-0 items-center gap-1.5 text-ink-secondary">
              <span className="truncate font-medium">{lead.source}</span>
              {relTime && <span className="shrink-0 text-ink-muted">· {relTime}</span>}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/news/${encodeURIComponent(lead.id)}`}
                className={`inline-flex items-center gap-1 rounded font-semibold text-brand transition-colors duration-200 hover:text-brand-hover ${FOCUS_RING}`}
              >
                <span>{t.news.briefing.readEditorial}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              {safeOriginalUrl && (
                <a
                  href={safeOriginalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 rounded font-medium text-ink-secondary transition-colors duration-200 hover:text-gold-text ${FOCUS_RING}`}
                >
                  <span>{t.news.briefing.openOriginalSource}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

function SectorPulseTile({
  item,
  onSelect,
}: {
  item: SectorPulseItem;
  onSelect: (topic: NewsTopic) => void;
}) {
  const { t } = useTranslation();
  const topicLabel = t.news.topics[item.topic]?.label ?? item.topic;
  const moodLabel = t.sentiment[item.dominantSentiment] || t.sentiment.neutral;
  const total = item.articleCount;
  const posWidth = total > 0 ? Math.round((item.positiveCount / total) * 100) : 0;
  const negWidth = total > 0 ? Math.round((item.negativeCount / total) * 100) : 0;
  const neuWidth = total > 0 ? Math.max(0, 100 - posWidth - negWidth) : 100;

  return (
    <button
      id={`briefing-sector-${item.topic}`}
      type="button"
      onClick={() => onSelect(item.topic)}
      aria-label={interpolate(t.news.briefing.sectorOpenAria, {
        topic: topicLabel,
        count: item.articleCount,
      })}
      className={`editorial-surface editorial-surface-interactive group flex flex-col justify-between rounded-2xl p-4 text-left ${FOCUS_RING}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-2 text-xs font-semibold leading-snug text-ink group-hover:text-brand">
          {topicLabel}
        </span>
        <ArrowUpRight
          className="h-3.5 w-3.5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gold-text"
          aria-hidden="true"
        />
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {item.articleCount}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              SENTIMENT_PILL_STYLE[item.dominantSentiment] ||
              SENTIMENT_PILL_STYLE.neutral
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                SENTIMENT_DOT_STYLE[item.dominantSentiment] ||
                SENTIMENT_DOT_STYLE.neutral
              }`}
              aria-hidden="true"
            />
            {moodLabel}
          </span>
        </div>

        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-elevated">
          {total > 0 ? (
            <>
              {posWidth > 0 && (
                <div
                  className="h-full bg-positive transition-all duration-300"
                  style={{ width: `${posWidth}%` }}
                />
              )}
              {neuWidth > 0 && (
                <div
                  className="h-full bg-line-strong transition-all duration-300"
                  style={{ width: `${neuWidth}%` }}
                />
              )}
              {negWidth > 0 && (
                <div
                  className="h-full bg-negative transition-all duration-300"
                  style={{ width: `${negWidth}%` }}
                />
              )}
            </>
          ) : (
            <div className="h-full w-full bg-line/60" />
          )}
        </div>

        <p className="font-mono text-[10px] text-ink-muted tabular-nums">
          {interpolate(t.news.briefing.sectorArticleCount, {
            count: item.articleCount,
          })}
        </p>
      </div>
    </button>
  );
}

export interface DailyBriefingViewProps {
  articles: NewsArticleItem[];
  updatedAt: string;
  isAuthenticated: boolean;
  subscribedLanguages: NewsLanguage[];
  scope: BriefingScope;
  onScopeChange: (next: BriefingScope) => void;
  onSelectSector: (topic: NewsTopic) => void;
}

export function DailyBriefingView({
  articles,
  updatedAt,
  isAuthenticated,
  subscribedLanguages,
  scope,
  onScopeChange,
  onSelectSector,
}: DailyBriefingViewProps) {
  const { locale, t } = useTranslation();

  const clockSnapshot = useSyncExternalStore(
    subscribeClock,
    getClientClockSnapshot,
    getServerClockSnapshot
  );

  const { hour, date } = useMemo(
    () => parseClockSnapshot(clockSnapshot, updatedAt),
    [clockSnapshot, updatedAt]
  );

  const period = getBriefingPeriod(hour);
  const PeriodIcon = PERIOD_ICON[period];

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat(getIntlLocale(locale), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date),
    [date, locale]
  );

  const activeLanguages = useMemo<NewsLanguage[]>(() => {
    if (scope === "all") return [];
    if (scope === "subscribed") {
      return isAuthenticated && subscribedLanguages.length > 0
        ? subscribedLanguages
        : [];
    }
    return [scope];
  }, [scope, isAuthenticated, subscribedLanguages]);

  const briefing = useMemo(
    () =>
      buildDailyBriefing(articles, {
        languages: activeLanguages,
        referenceIso: updatedAt,
        maxCards: 6,
      }),
    [articles, activeLanguages, updatedAt]
  );

  const topTopicsSummary = useMemo(() => {
    if (briefing.topTopics.length === 0) {
      return t.news.briefing.summaryLineFallback;
    }
    const labels = briefing.topTopics.map(
      (slug) => t.news.topics[slug]?.label ?? slug
    );
    return interpolate(t.news.briefing.summaryLine, {
      topics: labels.join(" · "),
    });
  }, [briefing.topTopics, t]);

  const moodBadgeLabel =
    briefing.pulse.dominantMood === "positive"
      ? t.news.briefing.moodPositive
      : briefing.pulse.dominantMood === "negative"
      ? t.news.briefing.moodNegative
      : t.news.briefing.moodNeutral;

  const { pulse, focusCards, sectorPulse } = briefing;

  return (
    <div className="editorial-fade-in space-y-6">
      {/* 1. Briefing Header & 24h Market Sentiment Pulse */}
      <section className="editorial-surface relative overflow-hidden rounded-3xl">
        <div
          className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold/75 to-transparent"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(184,146,58,0.16),transparent_68%)] dark:bg-[radial-gradient(circle,rgba(229,199,107,0.18),transparent_68%)]"
          aria-hidden="true"
        />

        <div className="relative p-5 sm:p-7">
          {/* Meta row: period pill + date on left, language scope on right */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold-soft px-3 py-1 text-xs font-semibold text-gold-text">
                <PeriodIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.news.briefing.eyebrow[period]}</span>
              </span>
              <span className="text-xs font-medium capitalize text-ink-secondary">
                {formattedDate}
              </span>
            </div>

            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-elevated/85 p-1"
              role="group"
              aria-label={t.news.briefing.scopeLabel}
            >
              {isAuthenticated && (
                <button
                  id="briefing-scope-subscribed"
                  type="button"
                  aria-pressed={scope === "subscribed"}
                  onClick={() => onScopeChange("subscribed")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${FOCUS_RING} ${
                    scope === "subscribed"
                      ? "bg-surface text-brand shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {t.news.briefing.scopeSubscribed}
                </button>
              )}
              <button
                id="briefing-scope-all"
                type="button"
                aria-pressed={scope === "all"}
                onClick={() => onScopeChange("all")}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${FOCUS_RING} ${
                  scope === "all"
                    ? "bg-surface text-brand shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {t.common.all}
              </button>
              {NEWS_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  id={`briefing-scope-${lang.code}`}
                  type="button"
                  aria-pressed={scope === lang.code}
                  title={t.news.languageNames[lang.code]}
                  onClick={() => onScopeChange(lang.code)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold whitespace-nowrap transition ${FOCUS_RING} ${
                    scope === lang.code
                      ? "bg-surface text-brand shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {lang.badge}
                </button>
              ))}
            </div>
          </div>

          {/* Two-column Briefing Hero */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <h2 className="text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">
                {t.news.briefing.greeting[period]}.{" "}
                <span className="text-gold-text">
                  {t.news.briefing.headlineSuffix}
                </span>
              </h2>
              <p className="max-w-[62ch] text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                {topTopicsSummary}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="inline-flex items-center rounded-full bg-elevated px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
                  {interpolate(t.news.briefing.evaluatedStats, {
                    articles: pulse.totalEvaluated,
                    sources: pulse.uniqueSourcesCount,
                  })}
                </span>
                <span className="inline-flex items-center rounded-full border border-line/70 bg-canvas/60 px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                  {pulse.windowIs24h
                    ? t.news.briefing.window24h
                    : t.news.briefing.windowCurrentFeed}
                </span>
              </div>
            </div>

            {/* Market Sentiment Pulse Card */}
            <div className="rounded-2xl border border-gold/20 bg-canvas/65 p-4 backdrop-blur-sm sm:p-5 lg:col-span-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                    {t.news.briefing.sentimentPulseTitle}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        SENTIMENT_PILL_STYLE[pulse.dominantMood]
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          SENTIMENT_DOT_STYLE[pulse.dominantMood]
                        }`}
                        aria-hidden="true"
                      />
                      {moodBadgeLabel}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    {t.news.briefing.sentimentIndexLabel}
                  </p>
                  <p className="font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
                    {pulse.averageScore}
                    <span className="text-xs font-normal text-ink-muted">/100</span>
                  </p>
                </div>
              </div>

              {/* 3-segment visual sentiment bar */}
              <div
                role="img"
                aria-label={interpolate(t.news.briefing.sentimentBarAria, {
                  positive: pulse.positivePct,
                  neutral: pulse.neutralPct,
                  negative: pulse.negativePct,
                })}
                className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-elevated p-[1px]"
              >
                {pulse.totalEvaluated > 0 ? (
                  <>
                    {pulse.positivePct > 0 && (
                      <div
                        className="h-full rounded-l-full bg-positive transition-all duration-300"
                        style={{ width: `${pulse.positivePct}%` }}
                      />
                    )}
                    {pulse.neutralPct > 0 && (
                      <div
                        className="h-full bg-line-strong transition-all duration-300"
                        style={{ width: `${pulse.neutralPct}%` }}
                      />
                    )}
                    {pulse.negativePct > 0 && (
                      <div
                        className="h-full rounded-r-full bg-negative transition-all duration-300"
                        style={{ width: `${pulse.negativePct}%` }}
                      />
                    )}
                  </>
                ) : (
                  <div className="h-full w-full rounded-full bg-line/60" />
                )}
              </div>

              {/* Legend */}
              <div className="mt-3.5 grid grid-cols-3 gap-2 text-xs">
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                    <span className="h-2 w-2 rounded-full bg-positive" aria-hidden="true" />
                    {t.sentiment.positive}
                  </span>
                  <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {pulse.positivePct}%{" "}
                    <span className="text-[11px] font-normal text-ink-muted">
                      ({pulse.positiveCount})
                    </span>
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                    <span className="h-2 w-2 rounded-full bg-line-strong" aria-hidden="true" />
                    {t.sentiment.neutral}
                  </span>
                  <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {pulse.neutralPct}%{" "}
                    <span className="text-[11px] font-normal text-ink-muted">
                      ({pulse.neutralCount})
                    </span>
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                    <span className="h-2 w-2 rounded-full bg-negative" aria-hidden="true" />
                    {t.sentiment.negative}
                  </span>
                  <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                    {pulse.negativePct}%{" "}
                    <span className="text-[11px] font-normal text-ink-muted">
                      ({pulse.negativeCount})
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {briefing.scopedCount === 0 ? (
        <div className="editorial-surface rounded-2xl p-10 text-center">
          <p className="text-sm text-ink-secondary">{t.news.briefing.emptyBriefing}</p>
          <button
            type="button"
            onClick={() => onScopeChange("all")}
            className={`mt-4 inline-flex items-center rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-ink transition hover:bg-brand-hover ${FOCUS_RING}`}
          >
            {t.news.briefing.showAllLanguages}
          </button>
        </div>
      ) : (
        <>
          {/* 2. Top Events Today (4–6 Bento Focus Cards) */}
          <section className="space-y-3.5" aria-labelledby="briefing-top-events-heading">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-text">
                  {t.news.briefing.topEventsEyebrow}
                </p>
                <h2
                  id="briefing-top-events-heading"
                  className="mt-0.5 text-lg font-semibold tracking-tight text-ink sm:text-xl"
                >
                  {t.news.briefing.topEventsTitle}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {t.news.briefing.topEventsHint}
                </p>
              </div>
              <span className="rounded-full border border-gold/25 bg-gold-soft px-2.5 py-1 font-mono text-[11px] font-semibold text-gold-text tabular-nums">
                {interpolate(t.news.briefing.topicsCountBadge, {
                  count: focusCards.length,
                })}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
              {focusCards.map((card, index) => (
                <FocusEventCard
                  key={card.id}
                  card={card}
                  index={index}
                  total={focusCards.length}
                />
              ))}
            </div>
          </section>

          {/* 3. Sector Pulse (compact overview tiles linking to filtered feed) */}
          <section className="space-y-3.5" aria-labelledby="briefing-sector-pulse-heading">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-text">
                {t.news.briefing.sectorPulseEyebrow}
              </p>
              <h2
                id="briefing-sector-pulse-heading"
                className="mt-0.5 text-lg font-semibold tracking-tight text-ink sm:text-xl"
              >
                {t.news.briefing.sectorPulseTitle}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {t.news.briefing.sectorPulseHint}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {sectorPulse.map((item) => (
                <SectorPulseTile
                  key={item.topic}
                  item={item}
                  onSelect={onSelectSector}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
