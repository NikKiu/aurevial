"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Cloud, HardDrive, Star } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { interpolate } from "@/locales";
import { BlurText } from "./BlurText";
import { CountUp } from "./CountUp";
import { useLandingScroll } from "./LandingMotionProvider";
import { MarketDepthStage } from "./MarketDepthStage";
import { SpotlightCard } from "./SpotlightCard";
import { STAGE_HEIGHT, STAGE_NODES, STAGE_WIDTH, sampleChartY } from "./chartCurve";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface HorizontalChartJourneyProps {
  indices: IndexQuote[] | null;
  news: NewsItem[] | null;
  updatedAt: string | null;
}

const SECTION_IDS = [
  "station-0",
  "station-1",
  "methodik",
  "station-3",
  "station-4",
] as const;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const FALLBACK_INDICES: IndexQuote[] = [
  {
    symbol: "^GDAXI",
    name: "DAX",
    region: "DE",
    price: 20480.5,
    change: 142.3,
    change_percent: 0.7,
    currency: "EUR",
    sparkline: [19950, 20020, 20110, 20080, 20210, 20330, 20480],
  },
  {
    symbol: "^GSPC",
    name: "S&P 500",
    region: "US",
    price: 6048.2,
    change: 28.4,
    change_percent: 0.47,
    currency: "USD",
    sparkline: [5960, 5985, 5972, 6001, 6015, 6029, 6048],
  },
  {
    symbol: "^IXIC",
    name: "NASDAQ Composite",
    region: "US",
    price: 19842.1,
    change: -38.6,
    change_percent: -0.19,
    currency: "USD",
    sparkline: [19920, 19955, 19910, 19895, 19860, 19875, 19842],
  },
  {
    symbol: "^DJI",
    name: "Dow Jones",
    region: "US",
    price: 43812.4,
    change: 164.8,
    change_percent: 0.38,
    currency: "USD",
    sparkline: [43390, 43480, 43510, 43605, 43680, 43750, 43812],
  },
  {
    symbol: "^STOXX50E",
    name: "EURO STOXX 50",
    region: "EU",
    price: 5112.9,
    change: 24.1,
    change_percent: 0.47,
    currency: "EUR",
    sparkline: [5030, 5055, 5048, 5071, 5088, 5094, 5112],
  },
];

const SCORE_PILLARS = [
  { key: "analyst", weight: 45 },
  { key: "sentiment", weight: 30 },
  { key: "momentum", weight: 25 },
] as const;

const SIGNAL_SCALE = [
  {
    range: "75–100",
    signal: "Strong Buy",
    meaningKey: "strongBuy" as const,
    badgeClass:
      "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    range: "60–74",
    signal: "Watch",
    meaningKey: "watch" as const,
    badgeClass:
      "border-teal-600/30 bg-teal-500/12 text-teal-800 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300",
  },
  {
    range: "40–59",
    signal: "Hold",
    meaningKey: "hold" as const,
    badgeClass:
      "border-amber-600/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    range: "0–39",
    signal: "Avoid",
    meaningKey: "avoid" as const,
    badgeClass:
      "border-rose-600/30 bg-rose-500/12 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300",
  },
] as const;

const FALLBACK_NEWS: {
  title: string;
  publisher: string;
  related_ticker: string | null;
  sentiment_label: "positive" | "neutral" | "negative";
  sentiment_score: number;
}[] = [
  {
    title: "Chip-Nachfrage treibt Rechenzentrums-Umsätze auf neues Rekordniveau",
    publisher: "Reuters Markets",
    related_ticker: "NVDA",
    sentiment_label: "positive",
    sentiment_score: 81,
  },
  {
    title: "EZB signalisiert ruhige Zinspolitik bei abnehmendem Inflationsdruck",
    publisher: "Handelsblatt",
    related_ticker: "SAP.DE",
    sentiment_label: "neutral",
    sentiment_score: 54,
  },
  {
    title: "Lieferketten und Zölle belasten zyklische Industriewerte im Quartal",
    publisher: "Financial Times",
    related_ticker: "SIE.DE",
    sentiment_label: "negative",
    sentiment_score: 34,
  },
];

const FALLBACK_WATCHLIST_META: Record<
  string,
  { name: string; currency: string; score: number }
> = {
  AAPL: { name: "Apple Inc.", currency: "USD", score: 71 },
  "SAP.DE": { name: "SAP SE", currency: "EUR", score: 78 },
  NVDA: { name: "NVIDIA Corp.", currency: "USD", score: 82 },
  MSFT: { name: "Microsoft Corp.", currency: "USD", score: 69 },
};

const SENTIMENT_BADGE = {
  positive: {
    cls: "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  neutral: {
    cls: "border-amber-600/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  negative: {
    cls: "border-rose-600/30 bg-rose-500/12 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300",
  },
} as const;

const PRIMARY_BTN = `inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 ${FOCUS_RING}`;

const SECONDARY_BTN = `inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface/95 px-5 py-3 text-sm font-semibold text-ink backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-elevated ${FOCUS_RING}`;

const GLASS_CARD =
  "rounded-2xl border border-line-strong/80 bg-surface/95 shadow-[0_20px_56px_-24px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:shadow-[0_24px_64px_-24px_rgba(0,0,0,0.68)]";

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function StationMarker({
  index,
  activeStation,
  eyebrow,
}: {
  index: number;
  activeStation: number;
  eyebrow: string;
}) {
  const isActive = activeStation === index;
  const isReached = activeStation >= index;
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full border transition-all duration-300 ${
          isActive
            ? "border-white bg-emerald-700 shadow-[0_0_0_4px_rgba(16,185,129,0.2)] dark:border-[#0b0d11] dark:bg-emerald-400"
            : isReached
            ? "border-emerald-700/40 bg-emerald-700/80 dark:border-emerald-400/40 dark:bg-emerald-400/80"
            : "border-line-strong bg-surface"
        }`}
      />
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
        {eyebrow}
      </p>
    </div>
  );
}

function IndexSummaryPill({
  indices,
  hasLiveData,
}: {
  indices: IndexQuote[];
  hasLiveData: boolean;
}) {
  const { locale, t } = useTranslation();
  const topThree = indices.filter((idx) => idx.price !== null).slice(0, 3);
  if (topThree.length === 0) return null;

  return (
    <div
      aria-label={t.landing.indexPillAria}
      className="inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl border border-line-strong/85 bg-surface/95 px-5 py-3.5 shadow-sm backdrop-blur-md"
    >
      {topThree.map((idx) => {
        const pos = (idx.change_percent ?? 0) >= 0;
        const pctSuffix = locale === "en" ? "%" : " %";
        return (
          <div
            key={idx.symbol}
            className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm tabular-nums"
          >
            <span className="font-semibold text-ink">{idx.name}</span>
            <span className="font-mono font-medium text-ink">
              <CountUp
                value={idx.price ?? 0}
                decimals={2}
                locale={locale}
                startRatio={0.92}
                durationMs={850}
              />
            </span>
            <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
              {formatCurrencyCode(idx.currency)}
            </span>
            <span
              className={`font-mono font-semibold ${
                pos
                  ? "text-emerald-800 dark:text-emerald-300"
                  : "text-rose-800 dark:text-rose-300"
              }`}
            >
              <CountUp
                value={idx.change_percent ?? 0}
                decimals={2}
                signed
                suffix={pctSuffix}
                locale={locale}
                durationMs={750}
              />
            </span>
          </div>
        );
      })}
      {!hasLiveData && (
        <span className="text-xs font-medium text-ink-secondary">
          {t.common.preview}
        </span>
      )}
    </div>
  );
}

function MarketListCard({
  indices,
  hasLiveData,
  updatedAt,
}: {
  indices: IndexQuote[];
  hasLiveData: boolean;
  updatedAt: string | null;
}) {
  const { locale, t } = useTranslation();
  const pctSuffix = locale === "en" ? "%" : " %";

  return (
    <SpotlightCard className={`${GLASS_CARD} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-ink">{t.landing.indexCardTitle}</h3>
          <p className="mt-0.5 font-mono text-xs text-ink-secondary">
            {hasLiveData && updatedAt
              ? interpolate(t.landing.indexCardLive, { time: formatTimestamp(updatedAt, locale) })
              : t.landing.indexCardPreview}
          </p>
        </div>
        <span className="rounded-md bg-elevated px-2 py-1 font-mono text-xs font-semibold text-ink-secondary">
          EUR / USD
        </span>
      </div>

      <ul className="divide-y divide-line">
        {indices.slice(0, 5).map((idx) => {
          const positive = (idx.change_percent ?? 0) >= 0;
          const hasPrice = idx.price !== null;
          return (
            <li
              key={idx.symbol}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{idx.name}</span>
                  <MarketStatusBadge
                    symbol={idx.symbol}
                    region={idx.region}
                    serverStatus={idx.market_status}
                    compact
                  />
                </div>
                <p className="mt-0.5 font-mono text-xs text-ink-secondary">
                  {idx.symbol} · {idx.region}
                </p>
              </div>

              <div className="hidden sm:block" aria-hidden="true">
                <Sparkline
                  values={idx.sparkline}
                  positive={positive}
                  className="h-6 w-16"
                />
              </div>

              <div className="shrink-0 text-right font-mono tabular-nums">
                <p className="text-sm font-semibold text-ink">
                  {hasPrice ? (
                    <CountUp
                      value={idx.price ?? 0}
                      decimals={2}
                      locale={locale}
                      startRatio={0.92}
                      durationMs={900}
                    />
                  ) : (
                    "—"
                  )}
                  {hasPrice && (
                    <span className="ml-1.5 text-xs font-medium text-ink-secondary">
                      {formatCurrencyCode(idx.currency)}
                    </span>
                  )}
                </p>
                <p
                  className={`text-sm font-semibold ${
                    !hasPrice
                      ? "text-ink-secondary"
                      : positive
                      ? "text-emerald-800 dark:text-emerald-300"
                      : "text-rose-800 dark:text-rose-300"
                  }`}
                >
                  {hasPrice ? (
                    <CountUp
                      value={idx.change_percent ?? 0}
                      decimals={2}
                      signed
                      suffix={pctSuffix}
                      locale={locale}
                      durationMs={850}
                    />
                  ) : (
                    t.common.notAvailable
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </SpotlightCard>
  );
}

function WatchlistCard({
  tickers,
  syncMode,
  isAuthenticated,
}: {
  tickers: string[];
  syncMode: "supabase" | "local";
  isAuthenticated: boolean;
}) {
  const { locale, t } = useTranslation();
  const displayTickers =
    tickers.length > 0 ? tickers.slice(0, 4) : ["AAPL", "SAP.DE", "NVDA", "MSFT"];
  const isExample = tickers.length === 0;

  return (
    <SpotlightCard className={`${GLASS_CARD} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {isExample ? t.landing.watchlistPreviewTitle : t.landing.watchlistUserTitle}
          </h3>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {syncMode === "supabase"
              ? t.landing.watchlistSyncCloud
              : t.landing.watchlistSyncLocal}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong/80 bg-elevated px-2.5 py-1 text-xs font-medium text-ink-secondary">
          {syncMode === "supabase" ? (
            <>
              <Cloud className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Supabase &amp; RLS
            </>
          ) : (
            <>
              <HardDrive className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
              localStorage
            </>
          )}
        </span>
      </div>

      <ul className="divide-y divide-line">
        {displayTickers.map((symbol) => {
          const meta = FALLBACK_WATCHLIST_META[symbol];
          const currency =
            meta?.currency || (symbol.endsWith(".DE") ? "EUR" : "USD");
          return (
            <li
              key={symbol}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Star
                  className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-ink">
                      {symbol}
                    </span>
                    <MarketStatusBadge symbol={symbol} compact />
                  </div>
                  <p className="truncate text-xs text-ink-secondary">
                    {meta?.name || t.landing.watchlistCustomName}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 font-mono tabular-nums">
                <span className="text-xs font-medium text-ink-secondary">
                  {currency}
                </span>
                {meta ? (
                  <span className="rounded-md border border-emerald-600/30 bg-emerald-500/12 px-2 py-0.5 text-sm font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <CountUp value={meta.score} locale={locale} durationMs={850} />
                  </span>
                ) : (
                  <Link
                    href={`/stock/${encodeURIComponent(symbol)}`}
                    className={`rounded font-sans text-xs font-semibold text-brand hover:underline ${FOCUS_RING}`}
                  >
                    {t.common.open}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink-secondary">
        {isAuthenticated
          ? t.landing.watchlistFooterAuth
          : t.landing.watchlistFooterGuest}
      </p>
    </SpotlightCard>
  );
}

export function HorizontalChartJourney({
  indices,
  news,
  updatedAt,
}: HorizontalChartJourneyProps) {
  const { locale, t } = useTranslation();
  const { scrollToElement } = useLandingScroll();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const revealClipRef = useRef<HTMLDivElement | null>(null);
  const activeNodeRef = useRef<HTMLDivElement | null>(null);
  const dropLineRef = useRef<HTMLDivElement | null>(null);
  const bgParallaxRef = useRef<HTMLDivElement | null>(null);
  const chartParallaxRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [activeStation, setActiveStation] = useState(0);

  // Unified GSAP ScrollTrigger choreography:
  // - Scrubbed multi-layer price & liquidity curve (scrub: 0.9)
  // - 3-layer subtle parallax (background slower, chart midground, cards foreground)
  // - One-shot physically crisp reveals (no permanent blur on body copy)
  // - Active chapter node tracking
  useGSAP(
    () => {
      const container = stageRef.current;
      if (!container || reducedMotion) return;

      const startX = STAGE_NODES[0].x;
      const endX = STAGE_NODES[4].x;
      const proxy = { progress: 0 };

      const applyCurveProgress = (progress: number) => {
        const clamped = Math.max(0, Math.min(1, progress));
        const x = startX + (endX - startX) * clamped;
        const y = sampleChartY(x);
        const leftPct = (x / STAGE_WIDTH) * 100;
        const topPct = (y / STAGE_HEIGHT) * 100;
        const rightInset = Math.max(0, 100 - leftPct);

        if (revealClipRef.current) {
          revealClipRef.current.style.clipPath = `inset(0 ${rightInset.toFixed(3)}% 0 0)`;
        }
        if (activeNodeRef.current) {
          activeNodeRef.current.style.left = `${leftPct.toFixed(3)}%`;
          activeNodeRef.current.style.top = `${topPct.toFixed(3)}%`;
        }
        if (dropLineRef.current) {
          dropLineRef.current.style.left = `${leftPct.toFixed(3)}%`;
          dropLineRef.current.style.top = `${topPct.toFixed(3)}%`;
        }
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${clamped.toFixed(4)})`;
        }
      };

      applyCurveProgress(0);

      gsap.to(proxy, {
        progress: 1,
        ease: "none",
        onUpdate: () => applyCurveProgress(proxy.progress),
        scrollTrigger: {
          trigger: container,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.9,
        },
      });

      // Layer 1 & 2 gentle vertical parallax
      if (bgParallaxRef.current) {
        gsap.fromTo(
          bgParallaxRef.current,
          { y: 0 },
          {
            y: -48,
            ease: "none",
            scrollTrigger: {
              trigger: container,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.9,
            },
          }
        );
      }
      if (chartParallaxRef.current) {
        gsap.fromTo(
          chartParallaxRef.current,
          { y: 18 },
          {
            y: -26,
            ease: "none",
            scrollTrigger: {
              trigger: container,
              start: "top top",
              end: "bottom bottom",
              scrub: 0.9,
            },
          }
        );
      }

      // Active chapter detection for curve milestone nodes & sticky progress pill
      SECTION_IDS.forEach((id, index) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: "top 58%",
          end: "bottom 42%",
          onEnter: () => setActiveStation(index),
          onEnterBack: () => setActiveStation(index),
        });
      });

      // Crisp one-shot foreground reveals (no blur on readable body copy)
      gsap.utils.toArray<HTMLElement>("[data-reveal-section]").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 24, opacity: 0, scale: 0.985 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.72,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: el,
              start: "top 86%",
              once: true,
            },
          }
        );
      });

      // Staggered card reveals (e.g. news cards)
      gsap.utils.toArray<HTMLElement>("[data-reveal-group]").forEach((group) => {
        const cards = group.querySelectorAll<HTMLElement>("[data-reveal-card]");
        if (cards.length === 0) return;
        gsap.fromTo(
          cards,
          { y: 24, opacity: 0, scale: 0.985 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.68,
            stagger: 0.09,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: group,
              start: "top 85%",
              once: true,
            },
          }
        );
      });

      // Score pillar bars animate smoothly once
      gsap.utils.toArray<HTMLElement>("[data-score-bar]").forEach((bar) => {
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: {
              trigger: bar,
              start: "top 88%",
              once: true,
            },
          }
        );
      });
    },
    { scope: stageRef, dependencies: [reducedMotion] }
  );

  // Support direct anchor links to /#methodik
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.location.hash === "#methodik") {
      const timer = window.setTimeout(() => scrollToElement("methodik"), 120);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [scrollToElement]);

  const effectiveIndices =
    indices && indices.length > 0 ? indices : FALLBACK_INDICES;
  const hasLiveIndices = Boolean(indices && indices.length > 0);

  const localizedFallbackNews = [
    { ...FALLBACK_NEWS[0], title: t.landing.s3FallbackNews.n1Title },
    { ...FALLBACK_NEWS[1], title: t.landing.s3FallbackNews.n2Title },
    { ...FALLBACK_NEWS[2], title: t.landing.s3FallbackNews.n3Title },
  ];
  const effectiveNews =
    news && news.length >= 3
      ? news.slice(0, 3).map((item) => ({
          title: item.title,
          publisher: item.publisher,
          related_ticker: item.related_ticker,
          sentiment_label: item.sentiment_label,
          sentiment_score: item.sentiment_score,
        }))
      : localizedFallbackNews;
  const hasLiveNews = Boolean(news && news.length >= 3);

  const stationShortLabels = [
    t.landing.stationLabels.s0,
    t.landing.stationLabels.s1,
    t.landing.stationLabels.s2,
    t.landing.stationLabels.s3,
    t.landing.stationLabels.s4,
  ];
  const stationAriaLabels = [
    t.landing.stationAria.s0,
    t.landing.stationAria.s1,
    t.landing.stationAria.s2,
    t.landing.stationAria.s3,
    t.landing.stationAria.s4,
  ];
  const localizedPillars = [
    {
      ...SCORE_PILLARS[0],
      label: t.landing.pillars.analystLabel,
      detail: t.landing.pillars.analystDetail,
    },
    {
      ...SCORE_PILLARS[1],
      label: t.landing.pillars.sentimentLabel,
      detail: t.landing.pillars.sentimentDetail,
    },
    {
      ...SCORE_PILLARS[2],
      label: t.landing.pillars.momentumLabel,
      detail: t.landing.pillars.momentumDetail,
    },
  ];
  const sentimentLabelMap = {
    positive: t.sentiment.positive,
    neutral: t.sentiment.neutral,
    negative: t.sentiment.risk,
  };
  const pctSuffix = locale === "en" ? "%" : " %";

  return (
    <div ref={stageRef} className="full-bleed relative bg-canvas text-ink">
      {/* Sticky realistic 3-layer financial data stage backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-x-clip"
      >
        <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden">
          <MarketDepthStage
            activeStation={activeStation}
            reducedMotion={reducedMotion}
            revealClipRef={revealClipRef}
            activeNodeRef={activeNodeRef}
            dropLineRef={dropLineRef}
            bgParallaxRef={bgParallaxRef}
            chartParallaxRef={chartParallaxRef}
          />
        </div>
      </div>

      {/* Foreground Chapters (same exact section cadence & DE/EN/RU copy) */}
      <div className="relative z-10 overflow-x-clip">
        {/* ---------- STATION 0: HERO ---------- */}
        <section
          id={SECTION_IDS[0]}
          aria-label={t.landing.heroAria}
          className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-5xl flex-col items-center justify-center px-4 pb-20 pt-10 text-center sm:px-6 lg:px-8"
        >
          <div className="max-w-4xl space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong/80 bg-surface/92 px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand shadow-xs backdrop-blur-md">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
              />
              {t.landing.eyebrow}
            </p>

            <h1 className="text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl lg:leading-[1.05] xl:text-[4.15rem]">
              <span className="hidden sm:inline">
                <BlurText text={t.landing.headlineLine1} animateOnMount delayStepMs={48} />
                <br />
                <BlurText text={t.landing.headlineLine2} animateOnMount delayStepMs={56} />
              </span>
              <span className="sm:hidden">
                <BlurText text={t.landing.headlineMobile} animateOnMount delayStepMs={40} />
              </span>
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg lg:text-xl">
              {t.landing.subline}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
              <Link id="hero-cta-market" href="/market" className={PRIMARY_BTN}>
                {t.landing.ctaMarket}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link id="hero-cta-news" href="/news" className={SECONDARY_BTN}>
                {t.landing.ctaNews}
              </Link>
            </div>

            <div className="pt-3">
              <IndexSummaryPill
                indices={effectiveIndices}
                hasLiveData={hasLiveIndices}
              />
            </div>

            <button
              type="button"
              onClick={() => scrollToElement(SECTION_IDS[1])}
              className={`mt-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-medium text-ink-secondary transition hover:text-brand ${FOCUS_RING}`}
            >
              {t.landing.scrollHint}
            </button>
          </div>
        </section>

        {/* ---------- STATIONS 1..4 ---------- */}
        <div className="mx-auto max-w-7xl space-y-24 px-4 pb-20 pt-6 sm:px-6 lg:space-y-36 lg:px-8 lg:pb-28">
          {/* ---------- STATION 1: LIVE-MARKT-ÜBERBLICK ---------- */}
          <section
            id={SECTION_IDS[1]}
            aria-label={stationAriaLabels[1]}
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12"
          >
            <div
              data-reveal-section
              className="space-y-5 rounded-2xl border border-line/80 bg-surface/92 p-6 shadow-sm backdrop-blur-md sm:p-7 lg:col-span-5"
            >
              <StationMarker
                index={1}
                activeStation={activeStation}
                eyebrow={t.landing.s1Eyebrow}
              />
              <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                <BlurText text={t.landing.s1Title} />
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                {t.landing.s1Body}
              </p>
              <div className="pt-1">
                <Link href="/market" className={PRIMARY_BTN}>
                  {t.landing.ctaMarket}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div data-reveal-section className="lg:col-span-7">
              <MarketListCard
                indices={effectiveIndices}
                hasLiveData={hasLiveIndices}
                updatedAt={updatedAt}
              />
            </div>
          </section>

          {/* ---------- STATION 2: TRANSPARENTES SCORING ---------- */}
          <section
            id={SECTION_IDS[2]}
            aria-label={stationAriaLabels[2]}
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12"
          >
            <div
              data-reveal-section
              className="space-y-5 rounded-2xl border border-line/80 bg-surface/92 p-6 shadow-sm backdrop-blur-md sm:p-7 lg:col-span-5"
            >
              <StationMarker
                index={2}
                activeStation={activeStation}
                eyebrow={t.landing.s2Eyebrow}
              />
              <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                <BlurText text={t.landing.s2Title} />
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                {t.landing.s2Body}
              </p>
              <div className="pt-1">
                <Link href="/recommendations" className={PRIMARY_BTN}>
                  {t.landing.s2Cta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div data-reveal-section className="lg:col-span-7">
              <SpotlightCard className={`${GLASS_CARD} p-6 sm:p-7`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                  <h3 className="text-base font-semibold text-ink">
                    {t.landing.s2CardTitle}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                    45 / 30 / 25
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {localizedPillars.map((pillar) => (
                    <div key={pillar.key} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-semibold text-ink">
                          {pillar.label}
                        </span>
                        <span className="font-mono font-semibold text-brand tabular-nums">
                          <CountUp
                            value={pillar.weight}
                            suffix={pctSuffix}
                            locale={locale}
                            durationMs={850}
                          />
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          data-score-bar
                          className="h-full origin-left rounded-full bg-emerald-700 will-change-transform dark:bg-emerald-400"
                          style={{ width: `${pillar.weight}%` }}
                        />
                      </div>
                      <p className="text-xs text-ink-secondary">
                        {pillar.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-line pt-4 sm:grid-cols-2">
                  {SIGNAL_SCALE.map((tier) => (
                    <div
                      key={tier.signal}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-elevated/80 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                        >
                          {tier.signal}
                        </span>
                        <span className="ml-2 text-xs text-ink-secondary">
                          {t.landing.signalMeanings[tier.meaningKey]}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-medium text-ink-secondary tabular-nums">
                        {tier.range}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
                  {t.landing.s2RedistributeNote}
                </p>
              </SpotlightCard>
            </div>
          </section>

          {/* ---------- STATION 3: NEWS-SENTIMENT ---------- */}
          <section
            id={SECTION_IDS[3]}
            aria-label={stationAriaLabels[3]}
            className="space-y-8"
          >
            <div
              data-reveal-section
              className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-line/80 bg-surface/92 p-6 shadow-sm backdrop-blur-md sm:p-7 md:flex-row md:items-end"
            >
              <div className="max-w-2xl space-y-3">
                <StationMarker
                  index={3}
                  activeStation={activeStation}
                  eyebrow={t.landing.s3Eyebrow}
                />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl">
                  <BlurText text={t.landing.s3Title} />
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {t.landing.s3Body}
                </p>
              </div>
              <Link href="/news" className={`${PRIMARY_BTN} shrink-0`}>
                {t.landing.s3Cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div
              data-reveal-group
              className="grid grid-cols-1 gap-5 md:grid-cols-3"
            >
              {effectiveNews.map((item, i) => {
                const style = SENTIMENT_BADGE[item.sentiment_label];
                return (
                  <SpotlightCard
                    as="article"
                    key={`${item.title}-${i}`}
                    data-reveal-card
                    className={`${GLASS_CARD} flex flex-col justify-between p-5 sm:p-6`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-ink-secondary">
                          {item.publisher}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${style.cls}`}
                        >
                          {sentimentLabelMap[item.sentiment_label]} ·{" "}
                          <CountUp
                            value={Math.round(item.sentiment_score)}
                            locale={locale}
                            durationMs={800}
                          />
                        </span>
                      </div>
                      <h3 className="mt-3 text-sm font-semibold leading-snug text-ink sm:text-[15px]">
                        {item.title}
                      </h3>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-line pt-3 text-xs text-ink-secondary">
                      {item.related_ticker ? (
                        <span className="rounded bg-elevated px-2 py-0.5 font-mono font-semibold text-ink">
                          {item.related_ticker}
                        </span>
                      ) : (
                        <span>{t.landing.s3MacroLabel}</span>
                      )}
                      <span>{hasLiveNews ? t.common.live : t.common.preview}</span>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          </section>

          {/* ---------- STATION 4: WATCHLIST & CTA ---------- */}
          <section
            id={SECTION_IDS[4]}
            aria-label={stationAriaLabels[4]}
            className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12"
          >
            <div data-reveal-section className="order-2 lg:order-1 lg:col-span-6">
              <WatchlistCard
                tickers={tickers}
                syncMode={syncMode}
                isAuthenticated={Boolean(user)}
              />
            </div>

            <div
              data-reveal-section
              className="order-1 space-y-5 rounded-2xl border border-line/80 bg-surface/94 p-6 shadow-sm backdrop-blur-md sm:p-8 lg:order-2 lg:col-span-6"
            >
              <StationMarker
                index={4}
                activeStation={activeStation}
                eyebrow={t.landing.s4Eyebrow}
              />
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                <BlurText text={t.landing.s4Title} />
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                {t.landing.s4Body}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/market" className={PRIMARY_BTN}>
                  {t.landing.s4CtaMarket}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/recommendations" className={SECONDARY_BTN}>
                  {t.landing.s4CtaSignals}
                </Link>
                <Link
                  href={user ? "/watchlist" : "/login"}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold text-brand transition hover:underline ${FOCUS_RING}`}
                >
                  {user ? t.landing.s4ToWatchlist : t.landing.s4ToLogin}
                </Link>
              </div>
            </div>
          </section>
        </div>

        {/* Floating Sticky Chapter Progress Axis */}
        <div className="sticky bottom-4 z-30 mx-auto w-fit max-w-[calc(100%-2rem)] px-2 pb-4">
          <nav
            aria-label={t.landing.navAria}
            className="rounded-2xl border border-line-strong/85 bg-surface/94 px-3 py-2.5 shadow-[0_14px_40px_-16px_rgba(15,23,42,0.22)] backdrop-blur-xl sm:px-4 dark:shadow-[0_18px_48px_-16px_rgba(0,0,0,0.75)]"
          >
            <div
              className="mb-2 h-[2px] w-full overflow-hidden rounded-full bg-elevated"
              aria-hidden="true"
            >
              <div
                ref={progressBarRef}
                style={{ transform: reducedMotion ? "scaleX(1)" : "scaleX(0)" }}
                className="h-full origin-left rounded-full bg-emerald-700 will-change-transform dark:bg-emerald-400"
              />
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              {SECTION_IDS.map((id, index) => {
                const isActive = activeStation === index;
                const num = String(index).padStart(2, "0");
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => scrollToElement(id)}
                    aria-label={stationAriaLabels[index]}
                    aria-current={isActive ? "step" : undefined}
                    className={`rounded-lg px-2.5 py-1 font-mono text-xs font-semibold whitespace-nowrap transition sm:px-3 ${FOCUS_RING} ${
                      isActive
                        ? "bg-brand-soft text-brand"
                        : "text-ink-secondary hover:bg-elevated hover:text-ink"
                    }`}
                  >
                    <span className="hidden md:inline">{stationShortLabels[index]}</span>
                    <span className="md:hidden">
                      {isActive ? stationShortLabels[index] : num}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
