"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight, Cloud, HardDrive, Star } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { formatIndexPoints, formatPercent, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { CinematicBackdrop } from "./CinematicBackdrop";
import { BlurText } from "./BlurText";
import { SpotlightCard } from "./SpotlightCard";
import {
  AREA_PATH,
  CURVE_PATH,
  PRICE_GRID_LINES,
  STATION_NODES,
  TIME_GRID_LINES,
  VIEWBOX_HEIGHT,
  VIEWBOX_WIDTH,
  sampleChartY,
} from "./chartCurve";

interface HorizontalChartJourneyProps {
  indices: IndexQuote[] | null;
  news: NewsItem[] | null;
  updatedAt: string | null;
}

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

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
  {
    key: "analyst",
    label: "Analysten-Upside & Konsens",
    weight: 45,
    detail: "Abstand zum Kursziel-Ø sowie Buy/Hold/Sell-Verteilung",
  },
  {
    key: "sentiment",
    label: "News-Sentiment",
    weight: 30,
    detail: "Automatisierte Auswertung aktueller DE/EN-Schlagzeilen",
  },
  {
    key: "momentum",
    label: "Kurs-Momentum",
    weight: 25,
    detail: "30-Tage-Rendite und Abstand zum gleitenden Durchschnitt",
  },
] as const;

const SIGNAL_SCALE = [
  {
    range: "75–100",
    signal: "Strong Buy",
    meaning: "Starkes Potenzial",
    badgeClass:
      "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    range: "60–74",
    signal: "Watch",
    meaning: "Beobachten",
    badgeClass:
      "border-teal-600/30 bg-teal-500/12 text-teal-800 dark:border-teal-400/30 dark:bg-teal-500/15 dark:text-teal-300",
  },
  {
    range: "40–59",
    signal: "Hold",
    meaning: "Halten / Neutral",
    badgeClass:
      "border-amber-600/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    range: "0–39",
    signal: "Avoid",
    meaning: "Meiden / Vorsicht",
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
    label: "Positiv",
    cls: "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  neutral: {
    label: "Neutral",
    cls: "border-amber-600/30 bg-amber-500/12 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  negative: {
    label: "Risiko",
    cls: "border-rose-600/30 bg-rose-500/12 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300",
  },
} as const;

const PRIMARY_BTN = `inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 ${FOCUS_RING}`;

const SECONDARY_BTN = `inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface/95 px-5 py-3 text-sm font-semibold text-ink backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-elevated ${FOCUS_RING}`;

function IndexSummaryPill({
  indices,
  hasLiveData,
}: {
  indices: IndexQuote[];
  hasLiveData: boolean;
}) {
  const topThree = indices.filter((idx) => idx.price !== null).slice(0, 3);
  if (topThree.length === 0) return null;

  return (
    <div
      aria-label="Aktuelle Index-Kurzübersicht"
      className="inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl border border-line-strong/85 bg-surface/94 px-5 py-3.5 shadow-sm backdrop-blur-md"
    >
      {topThree.map((idx) => {
        const pos = (idx.change_percent ?? 0) >= 0;
        return (
          <div
            key={idx.symbol}
            className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm tabular-nums"
          >
            <span className="font-semibold text-ink">{idx.name}</span>
            <span className="font-mono font-medium text-ink">
              {formatIndexPoints(idx.price)}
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
              {formatPercent(idx.change_percent)}
            </span>
          </div>
        );
      })}
      {!hasLiveData && (
        <span className="text-xs font-medium text-ink-secondary">
          Vorschau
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
  return (
    <SpotlightCard className="rounded-2xl border border-line-strong/80 bg-surface/94 p-5 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.18)] backdrop-blur-xl sm:p-6 dark:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.72)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-ink">Globale Leitindizes</h3>
          <p className="mt-0.5 font-mono text-xs text-ink-secondary">
            {hasLiveData && updatedAt
              ? `Live · Stand ${formatTimestamp(updatedAt)}`
              : "Beispiel-Vorschau · 15 Min. TTL"}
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
                  {hasPrice ? formatIndexPoints(idx.price) : "—"}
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
                  {hasPrice ? formatPercent(idx.change_percent) : "n. v."}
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
  const displayTickers =
    tickers.length > 0 ? tickers.slice(0, 4) : ["AAPL", "SAP.DE", "NVDA", "MSFT"];
  const isExample = tickers.length === 0;

  return (
    <div className="rounded-2xl border border-line-strong/80 bg-surface/94 p-5 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.18)] backdrop-blur-xl sm:p-6 dark:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.72)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {isExample ? "Watchlist-Vorschau" : "Deine Watchlist"}
          </h3>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {syncMode === "supabase"
              ? "Synchronisiert via Supabase"
              : "Gast-Modus · lokal im Browser"}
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
                    {meta?.name || "Individueller Watchlist-Titel"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 font-mono tabular-nums">
                <span className="text-xs font-medium text-ink-secondary">
                  {currency}
                </span>
                {meta ? (
                  <span className="rounded-md border border-emerald-600/30 bg-emerald-500/12 px-2 py-0.5 text-sm font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {meta.score}
                  </span>
                ) : (
                  <Link
                    href={`/stock/${encodeURIComponent(symbol)}`}
                    className={`rounded font-sans text-xs font-semibold text-brand hover:underline ${FOCUS_RING}`}
                  >
                    Öffnen
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-ink-secondary">
        {isAuthenticated
          ? "Design-Modus und Favoriten sind automatisch geräteübergreifend synchron."
          : "Beim Login werden lokal gespeicherte Favoriten einmalig in dein Konto übernommen."}
      </p>
    </div>
  );
}

export function HorizontalChartJourney({
  indices,
  news,
  updatedAt,
}: HorizontalChartJourneyProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mobileRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();
  const [activeStation, setActiveStation] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion || !stageRef.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const desktopTrack = trackRef.current?.querySelector<HTMLElement>("[data-panorama]");
      if (desktopTrack && trackRef.current) {
        gsap.to(desktopTrack, {
          xPercent: -80,
          ease: "none",
          scrollTrigger: { trigger: trackRef.current, start: "top top", end: "bottom bottom", scrub: 0.8 },
        });
      }
      gsap.utils.toArray<HTMLElement>("[data-mobile-station]").forEach((station) => {
        gsap.fromTo(station, { opacity: 0.72, rotateX: 9, scale: 0.96, transformPerspective: 900 }, {
          opacity: 1, rotateX: 0, scale: 1, ease: "none",
          scrollTrigger: { trigger: station, start: "top 88%", end: "top 48%", scrub: 0.8 },
        });
      });
      const line = stageRef.current?.querySelector<SVGPathElement>("[data-mobile-chart-line]");
      if (line) {
        const length = line.getTotalLength();
        gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
        gsap.to(line, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: ".mobile-journey", start: "top top", end: "bottom bottom", scrub: 0.7 } });
      }
    }, stageRef);
    return () => ctx.revert();
  }, [shouldReduceMotion]);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  const { scrollYProgress: mobileProgress } = useScroll({ target: mobileRef, offset: ["start start", "end end"] });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.0005,
  });

  const journeyProgress = shouldReduceMotion ? scrollYProgress : smoothProgress;

  // Exact x-coordinate of the live-drawn curve tip across the 5000px viewBox.
  const headX = useTransform(
    journeyProgress,
    [0, 0.25, 0.5, 0.75, 1],
    shouldReduceMotion
      ? [4500, 4500, 4500, 4500, 4500]
      : [580, 1500, 2440, 3500, 4500]
  );
  const headY = useTransform(headX, (x) => sampleChartY(x));
  const headLeftPct = useTransform(headX, (x) => `${(x / VIEWBOX_WIDTH) * 100}%`);
  const headTopPct = useTransform(headY, (y) => `${(y / VIEWBOX_HEIGHT) * 100}%`);

  // GPU-composited clip-path reveals both curve stroke and vertical gradient area glow in perfect sync.
  const revealedClipPath = useTransform(
    headX,
    (x) =>
      `inset(0 ${Math.max(0, 100 - (x / VIEWBOX_WIDTH) * 100).toFixed(3)}% 0 0)`
  );

  // Scoring bar animations synced to Station 2 breakout.
  const barAnalystScale = useTransform(
    journeyProgress,
    [0.34, 0.5],
    shouldReduceMotion ? [1, 1] : [0.12, 1]
  );
  const barSentimentScale = useTransform(
    journeyProgress,
    [0.37, 0.52],
    shouldReduceMotion ? [1, 1] : [0.12, 1]
  );
  const barMomentumScale = useTransform(
    journeyProgress,
    [0.4, 0.54],
    shouldReduceMotion ? [1, 1] : [0.12, 1]
  );
  const barScales = [barAnalystScale, barSentimentScale, barMomentumScale];

  // Staggered parallax offsets for Station 3 editorial news cards relative to the plateau curve.
  const newsParallax0 = useTransform(
    journeyProgress,
    [0.58, 0.75, 0.92],
    shouldReduceMotion ? [0, 0, 0] : [18, 0, -10]
  );
  const newsParallax1 = useTransform(
    journeyProgress,
    [0.58, 0.75, 0.92],
    shouldReduceMotion ? [0, 0, 0] : [32, 0, -18]
  );
  const newsParallax2 = useTransform(
    journeyProgress,
    [0.58, 0.75, 0.92],
    shouldReduceMotion ? [0, 0, 0] : [46, 0, -26]
  );
  const newsParallax = [newsParallax0, newsParallax1, newsParallax2];

  useMotionValueEvent(journeyProgress, "change", (latest) => {
    const next =
      latest < 0.125
        ? 0
        : latest < 0.375
        ? 1
        : latest < 0.625
        ? 2
        : latest < 0.875
        ? 3
        : 4;
    setActiveStation((prev) => (prev === next ? prev : next));
  });
  useMotionValueEvent(mobileProgress, "change", (latest) => {
    if (window.innerWidth >= 1024) return;
    const next = latest < 0.18 ? 0 : latest < 0.38 ? 1 : latest < 0.58 ? 2 : latest < 0.8 ? 3 : 4;
    setActiveStation((prev) => (prev === next ? prev : next));
  });

  const scrollToStation = useCallback(
    (index: number) => {
      const el = trackRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(STATION_NODES.length - 1, index));
      const stop = STATION_NODES[clamped].progressStop;
      const scrollable = Math.max(0, el.offsetHeight - window.innerHeight);
      const targetTop = el.getBoundingClientRect().top + window.scrollY + scrollable * stop;
      window.scrollTo({
        top: targetTop,
        behavior: shouldReduceMotion ? "auto" : "smooth",
      });
    },
    [shouldReduceMotion]
  );

  // Support direct anchor links to /#methodik on desktop horizontal track.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "#methodik" && window.innerWidth >= 1024) {
      const timer = window.setTimeout(() => scrollToStation(2), 120);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [scrollToStation]);

  const effectiveIndices =
    indices && indices.length > 0 ? indices : FALLBACK_INDICES;
  const hasLiveIndices = Boolean(indices && indices.length > 0);
  const effectiveNews =
    news && news.length >= 3
      ? news.slice(0, 3).map((item) => ({
          title: item.title,
          publisher: item.publisher,
          related_ticker: item.related_ticker,
          sentiment_label: item.sentiment_label,
          sentiment_score: item.sentiment_score,
        }))
      : FALLBACK_NEWS;
  const hasLiveNews = Boolean(news && news.length >= 3);

  const revealInitial = shouldReduceMotion
    ? { opacity: 1, y: 0 }
    : { opacity: 0, y: 20 };

  return (
    <div ref={stageRef} className="full-bleed relative">
      {/* ==================== DESKTOP: HORIZONTAL CHART JOURNEY ==================== */}
      <div
        ref={trackRef}
        className="hidden h-[460vh] lg:block"
        aria-label="Horizontale Markt-Reise entlang der Kurslinie"
      >
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] w-full flex-col overflow-hidden">
          <CinematicBackdrop scrollProgress={journeyProgress} />

          {/* Main panoramic camera viewport */}
          <div className="relative flex-1 overflow-hidden">
            <motion.div
              data-panorama
              className="relative flex h-full w-[500vw] will-change-transform"
            >
              {/* Layer 1: Coordinate grid + faint guide curve (decorative) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                <svg
                  viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
                  preserveAspectRatio="none"
                  className="h-full w-full"
                >
                  {PRICE_GRID_LINES.map((line) => (
                    <line
                      key={line.y}
                      x1={0}
                      y1={line.y}
                      x2={VIEWBOX_WIDTH}
                      y2={line.y}
                      stroke="currentColor"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                      className="text-slate-900/[0.06] dark:text-slate-100/[0.07]"
                    />
                  ))}
                  {TIME_GRID_LINES.map((xPos) => (
                    <line
                      key={xPos}
                      x1={xPos}
                      y1={0}
                      x2={xPos}
                      y2={VIEWBOX_HEIGHT}
                      stroke="currentColor"
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                      className="text-slate-900/[0.045] dark:text-slate-100/[0.05]"
                    />
                  ))}
                  <path
                    d={CURVE_PATH}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    strokeDasharray="6 8"
                    vectorEffect="non-scaling-stroke"
                    className="text-emerald-700/20 dark:text-emerald-400/20"
                  />
                </svg>

                {/* Subtle axis labels on station edges */}
                {PRICE_GRID_LINES.map((line) => (
                  <span
                    key={`lbl-${line.y}`}
                    style={{ top: `${(line.y / VIEWBOX_HEIGHT) * 100}%` }}
                    className="absolute left-5 -translate-y-1/2 font-mono text-xs font-medium text-ink-secondary/75"
                  >
                    {line.label}
                  </span>
                ))}
              </div>

              {/* Layer 2: Live-drawn emerald curve + vertical gradient area glow */}
              <motion.div
                aria-hidden="true"
                style={{ clipPath: revealedClipPath }}
                className="pointer-events-none absolute inset-0"
              >
                <svg
                  viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
                  preserveAspectRatio="none"
                  className="h-full w-full text-emerald-600 dark:text-emerald-400"
                >
                  <defs>
                    <linearGradient
                      id="journey-area-gradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
                      <stop offset="55%" stopColor="currentColor" stopOpacity="0.07" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={AREA_PATH} fill="url(#journey-area-gradient)" />
                  <path
                    d={CURVE_PATH}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={7}
                    strokeOpacity={0.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={CURVE_PATH}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </motion.div>

              {/* Layer 3: Milestone Nodes + glowing live Head cursor */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                {STATION_NODES.slice(1).map((node) => {
                  const reached = shouldReduceMotion || activeStation >= node.index;
                  return (
                    <div
                      key={node.index}
                      style={{ left: node.leftPct, top: node.topPct }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                    >
                      <span
                        className={`block h-4 w-4 rounded-full border-2 transition duration-300 ${
                          reached
                            ? "border-white bg-emerald-600 shadow-[0_0_0_6px_rgba(16,185,129,0.22)] dark:border-[#0B0D11] dark:bg-emerald-400"
                            : "border-emerald-700/40 bg-surface dark:border-emerald-400/40"
                        }`}
                      />
                    </div>
                  );
                })}

                {/* Glowing Head following exact tip of the drawn chart line */}
                <motion.div
                  style={{ left: headLeftPct, top: headTopPct }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <span className="absolute inset-0 -m-3 rounded-full bg-emerald-500/30 blur-[3px]" />
                  <span className="relative block h-4 w-4 rounded-full bg-emerald-700 ring-2 ring-white dark:bg-emerald-300 dark:ring-[#0B0D11]" />
                </motion.div>
              </div>

              {/* ---------- STATION 0: HERO EINSTIEG (0vw..100vw) ---------- */}
              <section
                aria-label="Station 0: Einstieg"
                onFocusCapture={() => {
                  if (activeStation !== 0) scrollToStation(0);
                }}
                className="relative z-10 flex h-full w-screen shrink-0 flex-col items-center justify-center px-10 pb-36 pt-8 text-center"
              >
                <motion.div
                  initial={revealInitial}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                  className="max-w-4xl space-y-6"
                >
                  <p className="inline-block rounded-full border border-line-strong/70 bg-surface/90 px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-brand backdrop-blur-sm">
                    MarketPulse · Aktien · Marktdaten · News-Sentiment
                  </p>

                  <h1 className="text-5xl font-semibold tracking-[-0.035em] text-ink xl:text-[4.25rem] xl:leading-[1.04]"><BlurText>
                    Finanzmärkte klar lesen,
                    <br />
                    bevor der Lärm beginnt.
                  </BlurText></h1>

                  <p className="mx-auto max-w-2xl text-lg leading-relaxed text-ink-secondary xl:text-xl">
                    Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes
                    News-Sentiment und deine geräteübergreifende Watchlist —
                    entlang einer ruhigen, durchgehenden Kurslinie.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
                    <Link id="hero-cta-market" href="/market" className={PRIMARY_BTN}>
                      Zum Markt-Report
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link id="hero-cta-news" href="/news" className={SECONDARY_BTN}>
                      News entdecken
                    </Link>
                  </div>

                  <div className="pt-4">
                    <IndexSummaryPill
                      indices={effectiveIndices}
                      hasLiveData={hasLiveIndices}
                    />
                  </div>

                  <p className="pt-1 font-mono text-xs font-medium text-ink-secondary">
                    Scrollen, um entlang des Charts zu reisen →
                  </p>
                </motion.div>
              </section>

              {/* ---------- STATION 1: LIVE-MARKT-ÜBERBLICK (100vw..200vw) ---------- */}
              <section
                aria-label="Station 1: Live-Markt-Überblick"
                onFocusCapture={() => {
                  if (activeStation !== 1) scrollToStation(1);
                }}
                className="relative z-10 flex h-full w-screen shrink-0 items-center px-10 pb-32 pt-6"
              >
                <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-10">
                  <div className="col-span-5 space-y-5 rounded-2xl border border-line/70 bg-surface/85 p-7 backdrop-blur-md">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
                      Station 01 · Live-Markt-Überblick
                    </p>
                    <h2 className="text-3xl font-semibold tracking-[-0.025em] text-ink xl:text-4xl xl:leading-[1.12]">
                      Fünf Leitindizes. Ein ruhiger Horizont.
                    </h2>
                    <p className="text-base leading-relaxed text-ink-secondary">
                      DAX, S&amp;P 500, NASDAQ, Dow Jones und EURO STOXX 50 —
                      übersichtlich gebündelt mit Währungsangabe (EUR / USD),
                      aktueller Handelszeit und automatischem Tagesfazit.
                    </p>
                    <div className="pt-1">
                      <Link href="/market" className={PRIMARY_BTN}>
                        Zum Markt-Report
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div className="col-span-7">
                    <MarketListCard
                      indices={effectiveIndices}
                      hasLiveData={hasLiveIndices}
                      updatedAt={updatedAt}
                    />
                  </div>
                </div>
              </section>

              {/* ---------- STATION 2: TRANSPARENTES SCORING (200vw..300vw) ---------- */}
              <section
                aria-label="Station 2: Transparentes Scoring"
                onFocusCapture={() => {
                  if (activeStation !== 2) scrollToStation(2);
                }}
                className="relative z-10 flex h-full w-screen shrink-0 items-center px-10 pb-16 pt-8"
              >
                <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-10">
                  <div className="col-span-5 space-y-5 self-start rounded-2xl border border-line/70 bg-surface/88 p-7 backdrop-blur-md">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
                      Station 02 · Methodik &amp; Transparenz
                    </p>
                    <h2 className="text-3xl font-semibold tracking-[-0.025em] text-ink xl:text-4xl xl:leading-[1.12]">
                      Kein Blackbox-Algorithmus. Drei offene Säulen.
                    </h2>
                    <p className="text-base leading-relaxed text-ink-secondary">
                      Jeder Score zwischen 0 und 100 Punkten entsteht offen aus
                      Analysten-Zielen, News-Sentiment und Kurs-Momentum. Fehlen
                      einzelne Datenpunkte, werden die Gewichte automatisch
                      proportional neu verteilt.
                    </p>
                    <div className="pt-1">
                      <Link href="/recommendations" className={PRIMARY_BTN}>
                        Alle Kaufempfehlungen
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div className="col-span-7 rounded-2xl border border-line-strong/80 bg-surface/95 p-7 shadow-[0_24px_64px_-24px_rgba(15,23,42,0.18)] backdrop-blur-xl dark:shadow-[0_28px_72px_-24px_rgba(0,0,0,0.72)]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                      <h3 className="text-base font-semibold text-ink">
                        Score-Aufschlüsselung (0–100 Punkte)
                      </h3>
                      <span className="font-mono text-xs font-semibold text-brand">
                        45 / 30 / 25
                      </span>
                    </div>

                    <div className="mt-5 space-y-4">
                      {SCORE_PILLARS.map((pillar, i) => (
                        <div key={pillar.key} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="font-semibold text-ink">
                              {pillar.label}
                            </span>
                            <span className="font-mono font-semibold text-brand tabular-nums">
                              {pillar.weight} %
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                            <motion.div
                              className="h-full origin-left rounded-full bg-emerald-700 dark:bg-emerald-400"
                              style={{
                                width: `${pillar.weight}%`,
                                scaleX: barScales[i],
                              }}
                            />
                          </div>
                          <p className="text-xs text-ink-secondary">
                            {pillar.detail}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-line pt-4">
                      {SIGNAL_SCALE.map((tier) => (
                        <div
                          key={tier.signal}
                          className="flex items-center justify-between gap-2 rounded-lg border border-line bg-elevated/70 px-3 py-2"
                        >
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                          >
                            {tier.signal}
                          </span>
                          <span className="font-mono text-xs font-medium text-ink-secondary tabular-nums">
                            {tier.range}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* ---------- STATION 3: NEWS-SENTIMENT PLATEAU (300vw..400vw) ---------- */}
              <section
                aria-label="Station 3: Kuratiertes News-Sentiment"
                onFocusCapture={() => {
                  if (activeStation !== 3) scrollToStation(3);
                }}
                className="relative z-10 flex h-full w-screen shrink-0 flex-col justify-between px-10 pb-14 pt-10"
              >
                <div className="mx-auto flex w-full max-w-7xl items-end justify-between gap-8">
                  <div className="max-w-2xl space-y-3 rounded-2xl border border-line/70 bg-surface/88 p-6 backdrop-blur-md">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
                      Station 03 · Redaktioneller News-Hub
                    </p>
                    <h2 className="text-3xl font-semibold tracking-[-0.025em] text-ink xl:text-4xl">
                      Schlagzeilen nach Relevanz, nicht nach Lautstärke.
                    </h2>
                    <p className="text-base leading-relaxed text-ink-secondary">
                      Märkte, Unternehmen und Wirtschaftspolitik — dedupliziert,
                      nach Sentiment eingeordnet und direkt mit betroffenen
                      Aktien verknüpft.
                    </p>
                  </div>
                  <Link href="/news" className={`${PRIMARY_BTN} shrink-0`}>
                    News-Hub entdecken
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {/* Middle space leaves the plateau chart curve and Node 3 clearly unobstructed */}
                <div className="mx-auto grid w-full max-w-7xl grid-cols-3 gap-5 pt-28">
                  {effectiveNews.map((item, i) => {
                    const style = SENTIMENT_BADGE[item.sentiment_label];
                    return (
                      <motion.article
                        key={`${item.title}-${i}`}
                        style={{ y: newsParallax[i] }}
                        className="flex flex-col justify-between rounded-2xl border border-line-strong/80 bg-surface/95 p-5 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] backdrop-blur-xl dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.72)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-ink-secondary">
                            {item.publisher}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.cls}`}
                          >
                            {style.label} · {Math.round(item.sentiment_score)}
                          </span>
                        </div>
                        <h3 className="mt-3 text-sm font-semibold leading-snug text-ink">
                          {item.title}
                        </h3>
                        <div className="mt-4 flex items-center justify-between text-xs text-ink-secondary">
                          {item.related_ticker ? (
                            <span className="rounded bg-elevated px-2 py-0.5 font-mono font-semibold text-ink">
                              {item.related_ticker}
                            </span>
                          ) : (
                            <span>Makro-Meldung</span>
                          )}
                          <span>{hasLiveNews ? "Live" : "Vorschau"}</span>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </section>

              {/* ---------- STATION 4: GIPFEL & CTA (400vw..500vw) ---------- */}
              <section
                aria-label="Station 4: Watchlist-Sync und Start"
                onFocusCapture={() => {
                  if (activeStation !== 4) scrollToStation(4);
                }}
                className="relative z-10 flex h-full w-screen shrink-0 items-end px-10 pb-16 pt-44"
              >
                <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-10">
                  <div className="col-span-6">
                    <WatchlistCard
                      tickers={tickers}
                      syncMode={syncMode}
                      isAuthenticated={Boolean(user)}
                    />
                  </div>

                  <div className="col-span-6 space-y-5 rounded-2xl border border-line/70 bg-surface/90 p-8 backdrop-blur-md">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
                      Station 04 · Gipfel &amp; Start
                    </p>
                    <h2 className="text-3xl font-semibold tracking-[-0.03em] text-ink xl:text-4xl xl:leading-[1.12]">
                      Bereit für den heutigen Handelstag?
                    </h2>
                    <p className="text-base leading-relaxed text-ink-secondary">
                      Öffne den tagesaktuellen Markt-Report, prüfe transparente
                      Signale oder synchronisiere deine persönliche Watchlist
                      sicher über Supabase Auth &amp; Row Level Security.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link href="/market" className={PRIMARY_BTN}>
                        Markt-Report öffnen
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <Link href="/recommendations" className={SECONDARY_BTN}>
                        Signale ansehen
                      </Link>
                      <Link
                        href={user ? "/watchlist" : "/login"}
                        className={`rounded-lg px-3 py-2 text-sm font-semibold text-brand transition hover:underline ${FOCUS_RING}`}
                      >
                        {user ? "Zur Watchlist →" : "Anmelden →"}
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            </motion.div>
          </div>

          {/* Fixed Bottom Mini-Progress Axis Bar */}
          <nav
            aria-label="Chart-Stationen"
            className="relative z-20 border-t border-line bg-surface/94 px-8 py-3 backdrop-blur-xl"
          >
            <div className="mx-auto max-w-7xl space-y-2.5">
              <div
                className="h-1 w-full overflow-hidden rounded-full bg-elevated"
                aria-hidden="true"
              >
                <motion.div
                  className="h-full origin-left rounded-full bg-emerald-700 dark:bg-emerald-400"
                  style={{ scaleX: journeyProgress }}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                {STATION_NODES.map((node) => {
                  const isActive = activeStation === node.index;
                  return (
                    <button
                      key={node.index}
                      type="button"
                      onClick={() => scrollToStation(node.index)}
                      aria-label={node.ariaLabel}
                      aria-current={isActive ? "step" : undefined}
                      className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${FOCUS_RING} ${
                        isActive
                          ? "bg-brand-soft text-brand"
                          : "text-ink-secondary hover:bg-elevated hover:text-ink"
                      }`}
                    >
                      {node.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>
        </div>
      </div>

      {/* ==================== MOBILE & TABLET: VERTICAL CHART LINE ==================== */}
      <div ref={mobileRef} className="mobile-journey relative overflow-x-clip lg:hidden [perspective:900px]">
        <div className="sticky top-20 z-30 mx-auto w-fit rounded-full border border-line-strong/80 bg-surface/90 px-4 py-2 font-mono text-xs font-semibold text-ink shadow-lg backdrop-blur-xl" aria-live="polite">
          {STATION_NODES[activeStation]?.shortLabel ?? "00 · Einstieg"}
        </div>
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible opacity-70" viewBox="0 0 100 1000" preserveAspectRatio="none">
          <path data-mobile-chart-line d="M 8 0 C 88 90 12 170 50 260 S 90 390 38 500 S 18 650 58 740 S 90 880 50 1000" fill="none" stroke="currentColor" strokeWidth="1.2" className="text-emerald-700 dark:text-emerald-400" />
        </svg>
        {/* Station 0 Hero */}
        <section
          aria-label="MarketPulse Einführung"
          className="relative flex min-h-[calc(100svh-4rem)] flex-col items-center justify-center px-4 py-14 text-center sm:px-6"
        >
          <CinematicBackdrop scrollProgress={scrollYProgress} />
          <div className="relative z-10 max-w-2xl space-y-5">
            <p className="inline-block rounded-full border border-line-strong/70 bg-surface/92 px-3.5 py-1 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand backdrop-blur-sm">
              MarketPulse · Aktien · News
            </p>
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl sm:leading-[1.06]">
              Finanzmärkte klar lesen, bevor der Lärm beginnt.
            </h1>
            <p className="text-base leading-relaxed text-ink-secondary sm:text-lg">
              Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes
              News-Sentiment und deine geräteübergreifende Watchlist.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link href="/market" className={PRIMARY_BTN}>
                Zum Markt-Report
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/news" className={SECONDARY_BTN}>
                News entdecken
              </Link>
            </div>
            <div className="pt-3">
              <IndexSummaryPill
                indices={effectiveIndices}
                hasLiveData={hasLiveIndices}
              />
            </div>
          </div>
        </section>

        {/* Vertical Chart Line Stations 1..4 */}
        <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
          <div className="relative space-y-12 border-l-2 border-emerald-700/35 pl-6 sm:pl-8 dark:border-emerald-400/35">
            {/* Station 1 */}
            <section data-mobile-station aria-label="Station 1: Live-Markt-Überblick" className="relative space-y-4">
              <span
                aria-hidden="true"
                className="absolute -left-[33px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 sm:-left-[41px] dark:border-[#0B0D11] dark:bg-emerald-400"
              />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand">
                Station 01 · Live-Markt-Überblick
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Fünf Leitindizes. Ein ruhiger Horizont.
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                DAX, S&amp;P 500, NASDAQ, Dow Jones und EURO STOXX 50 — mit
                Währung (EUR / USD) und aktuellem Handelsstatus.
              </p>
              <MarketListCard
                indices={effectiveIndices}
                hasLiveData={hasLiveIndices}
                updatedAt={updatedAt}
              />
              <Link href="/market" className={PRIMARY_BTN}>
                Zum Markt-Report
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>

            {/* Station 2 */}
            <section
              id="methodik-mobile" data-mobile-station
              aria-label="Station 2: Transparentes Scoring"
              className="relative space-y-4"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[33px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 sm:-left-[41px] dark:border-[#0B0D11] dark:bg-emerald-400"
              />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand">
                Station 02 · Methodik &amp; Transparenz
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Kein Blackbox-Algorithmus. Drei offene Säulen.
              </h2>
              <div className="rounded-2xl border border-line-strong/80 bg-surface p-5 space-y-4">
                {SCORE_PILLARS.map((pillar) => (
                  <div key={pillar.key} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold text-ink">{pillar.label}</span>
                      <span className="font-mono font-semibold text-brand tabular-nums">
                        {pillar.weight} %
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400"
                        style={{ width: `${pillar.weight}%` }}
                      />
                    </div>
                    <p className="text-xs text-ink-secondary">{pillar.detail}</p>
                  </div>
                ))}
                <div className="grid grid-cols-1 gap-2 border-t border-line pt-4 sm:grid-cols-2">
                  {SIGNAL_SCALE.map((tier) => (
                    <div
                      key={tier.signal}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-elevated/70 px-3 py-2"
                    >
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                      >
                        {tier.signal}
                      </span>
                      <span className="font-mono text-xs text-ink-secondary tabular-nums">
                        {tier.range}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Fehlende Datenpunkte werden automatisch proportional auf 100 %
                  umgewichtet.
                </p>
              </div>
              <Link href="/recommendations" className={PRIMARY_BTN}>
                Alle Kaufempfehlungen
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>

            {/* Station 3 */}
            <section data-mobile-station aria-label="Station 3: Kuratiertes News-Sentiment" className="relative space-y-4">
              <span
                aria-hidden="true"
                className="absolute -left-[33px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 sm:-left-[41px] dark:border-[#0B0D11] dark:bg-emerald-400"
              />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand">
                Station 03 · Redaktioneller News-Hub
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Schlagzeilen nach Relevanz, nicht nach Lautstärke.
              </h2>
              <div className="space-y-3">
                {effectiveNews.map((item, i) => {
                  const style = SENTIMENT_BADGE[item.sentiment_label];
                  return (
                    <article
                      key={`${item.title}-${i}`}
                      className="rounded-xl border border-line-strong/80 bg-surface p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-ink-secondary">
                          {item.publisher}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.cls}`}
                        >
                          {style.label} · {Math.round(item.sentiment_score)}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold leading-snug text-ink">
                        {item.title}
                      </h3>
                    </article>
                  );
                })}
              </div>
              <Link href="/news" className={PRIMARY_BTN}>
                News-Hub entdecken
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </section>

            {/* Station 4 */}
            <section data-mobile-station aria-label="Station 4: Watchlist-Sync und Start" className="relative space-y-4">
              <span
                aria-hidden="true"
                className="absolute -left-[33px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-700 shadow-[0_0_0_4px_rgba(16,185,129,0.2)] sm:-left-[41px] dark:border-[#0B0D11] dark:bg-emerald-400"
              />
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand">
                Station 04 · Gipfel &amp; Start
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Bereit für den heutigen Handelstag?
              </h2>
              <WatchlistCard
                tickers={tickers}
                syncMode={syncMode}
                isAuthenticated={Boolean(user)}
              />
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/market" className={PRIMARY_BTN}>
                  Markt-Report öffnen
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={user ? "/watchlist" : "/login"}
                  className={SECONDARY_BTN}
                >
                  {user ? "Zur Watchlist" : "Anmelden"}
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
