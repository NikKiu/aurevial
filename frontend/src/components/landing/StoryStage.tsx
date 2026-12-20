"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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

interface StoryStageProps {
  indices: IndexQuote[] | null;
  news: NewsItem[] | null;
  updatedAt: string | null;
}

const CHAPTERS = [
  {
    id: "01",
    short: "Märkte",
    route: "/market",
    eyebrow: "Kapitel 01 · Live-Markt-Überblick",
    title: "Fünf Leitindizes. Ein ruhiger Horizont.",
    description:
      "DAX, S&P 500, NASDAQ, Dow Jones und EURO STOXX 50 — klar strukturiert mit Währungsangabe, Handelsstatus und automatischem Tagesfazit statt überladener Kurstabellen.",
    primaryCta: { href: "/market", label: "Zum Markt-Report" },
    secondaryCta: null,
  },
  {
    id: "02",
    short: "Scoring",
    route: "/recommendations",
    eyebrow: "Kapitel 02 · Methodik & Transparenz",
    title: "Kein Blackbox-Algorithmus. Drei offene Säulen.",
    description:
      "Jeder Score zwischen 0 und 100 setzt sich nachvollziehbar aus 45 % Analysten-Upside & Konsens, 30 % News-Sentiment und 25 % Kurs-Momentum zusammen. Fehlen Einzeldaten, werden die Gewichte automatisch proportional neu verteilt.",
    primaryCta: { href: "/recommendations", label: "Alle Kaufempfehlungen" },
    secondaryCta: null,
  },
  {
    id: "03",
    short: "News",
    route: "/news",
    eyebrow: "Kapitel 03 · Redaktioneller News-Hub",
    title: "Schlagzeilen nach Relevanz, nicht nach Lautstärke.",
    description:
      "Finanz-, Unternehmens- und Politikmeldungen werden dedupliziert, automatisiert nach Sentiment eingeordnet und direkt mit den betroffenen Tickern verknüpft.",
    primaryCta: { href: "/news", label: "News-Hub entdecken" },
    secondaryCta: null,
  },
  {
    id: "04",
    short: "Watchlist",
    route: "/watchlist",
    eyebrow: "Kapitel 04 · Watchlist & Synchronisation",
    title: "Deine Favoriten. Synchron über alle Geräte.",
    description:
      "Speichere beliebige Titel sofort als Gast im Browser oder synchronisiere Watchlist und Design-Präferenz verschlüsselt über Supabase Auth & Row Level Security.",
    primaryCta: { href: "/recommendations", label: "Zu den Signalen" },
    secondaryCta: { href: "/login", label: "Anmelden / Konto" },
  },
] as const;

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
    detail: "30-Tage-Rendite & Abstand zum gleitenden Durchschnitt",
  },
] as const;

const SIGNAL_SCALE = [
  {
    range: "75–100",
    signal: "Strong Buy",
    meaning: "Starkes Potenzial",
    badgeClass:
      "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  {
    range: "60–74",
    signal: "Watch",
    meaning: "Beobachten",
    badgeClass: "border-teal-500/25 bg-teal-500/12 text-teal-700 dark:text-teal-300",
  },
  {
    range: "40–59",
    signal: "Hold",
    meaning: "Halten / Neutral",
    badgeClass: "border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  {
    range: "0–39",
    signal: "Avoid",
    meaning: "Meiden / Vorsicht",
    badgeClass: "border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300",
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
  { name: string; currency: string; score: number; signal: string }
> = {
  AAPL: { name: "Apple Inc.", currency: "USD", score: 71, signal: "Watch" },
  "SAP.DE": { name: "SAP SE", currency: "EUR", score: 78, signal: "Strong Buy" },
  NVDA: { name: "NVIDIA Corp.", currency: "USD", score: 82, signal: "Strong Buy" },
  MSFT: { name: "Microsoft Corp.", currency: "USD", score: 69, signal: "Watch" },
};

const SENTIMENT_STYLES = {
  positive: {
    label: "Positiv",
    cls: "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  neutral: {
    label: "Neutral",
    cls: "border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  negative: {
    label: "Negativ",
    cls: "border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
} as const;

function MarketPreviewPanel({
  indices,
  isLive,
  updatedAt,
}: {
  indices: IndexQuote[];
  isLive: boolean;
  updatedAt: string | null;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div>
          <p className="text-sm font-semibold text-ink">Globale Leitindizes</p>
          <p className="font-mono text-[11px] text-ink-muted">
            {isLive && updatedAt
              ? `Live · Stand ${formatTimestamp(updatedAt)}`
              : "Beispiel-Vorschau · 15 Min. TTL"}
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-brand">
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
              className="flex items-center justify-between gap-3 py-3"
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
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  {idx.symbol} · {idx.region}
                </p>
              </div>

              <div className="hidden sm:block">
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
                    <span className="ml-1 text-[10px] font-normal text-ink-muted">
                      {formatCurrencyCode(idx.currency)}
                    </span>
                  )}
                </p>
                <p
                  className={`text-xs font-medium ${
                    !hasPrice
                      ? "text-ink-muted"
                      : positive
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {hasPrice ? formatPercent(idx.change_percent) : "n. v."}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function WatchlistPreviewPanel({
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <p className="text-sm font-semibold text-ink">
            {isExample ? "Watchlist-Vorschau" : "Deine gespeicherten Titel"}
          </p>
          <p className="font-mono text-[11px] text-ink-muted">
            {syncMode === "supabase"
              ? "Synchronisiert via Supabase"
              : "Gast-Modus · lokal im Browser"}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
          {syncMode === "supabase" ? (
            <>
              <Cloud className="h-3 w-3 text-brand" />
              Cloud &amp; RLS
            </>
          ) : (
            <>
              <HardDrive className="h-3 w-3 text-ink-muted" />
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
                <Star className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-ink">
                      {symbol}
                    </span>
                    <MarketStatusBadge symbol={symbol} compact />
                  </div>
                  <p className="truncate text-xs text-ink-muted">
                    {meta?.name || "Individueller Watchlist-Titel"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs tabular-nums">
                <span className="text-[11px] text-ink-muted">{currency}</span>
                {meta ? (
                  <span className="rounded-md border border-emerald-500/25 bg-emerald-500/12 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    {meta.score}
                  </span>
                ) : (
                  <Link
                    href={`/stock/${encodeURIComponent(symbol)}`}
                    className="font-sans text-xs font-medium text-brand hover:underline"
                  >
                    Öffnen
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
        <span>
          {isAuthenticated
            ? "Design-Modus & Favoriten sind automatisch synchron."
            : "Beim Login werden lokale Favoriten einmalig übernommen."}
        </span>
        <Link
          href={isAuthenticated ? "/watchlist" : "/login"}
          className="font-semibold text-brand hover:underline"
        >
          {isAuthenticated ? "Watchlist öffnen →" : "Konto anlegen →"}
        </Link>
      </div>
    </div>
  );
}

export function StoryStage({ indices, news, updatedAt }: StoryStageProps) {
  const storyRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();
  const [activeChapter, setActiveChapter] = useState(0);

  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  useMotionValueEvent(smoothProgress, "change", (latest) => {
    const nextIdx =
      latest < 0.25 ? 0 : latest < 0.52 ? 1 : latest < 0.78 ? 2 : 3;
    setActiveChapter((prev) => (prev === nextIdx ? prev : nextIdx));
  });

  const scrollToChapter = (chapterIndex: number) => {
    const el = storyRef.current;
    if (!el) return;
    const totalScrollable = el.offsetHeight - window.innerHeight;
    const targetStops = [0.04, 0.36, 0.65, 0.94];
    const targetTop =
      el.getBoundingClientRect().top +
      window.scrollY +
      Math.max(0, totalScrollable) * (targetStops[chapterIndex] ?? 0);
    window.scrollTo({
      top: targetTop,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  };

  // Ambient glow shift inside the sticky stage
  const glowX = useTransform(smoothProgress, [0, 0.5, 1], ["68%", "45%", "62%"]);
  const glowY = useTransform(smoothProgress, [0, 0.5, 1], ["28%", "52%", "64%"]);

  // Floating 3D-perspective glassmorphism stage transform
  const stageRotateX = useTransform(
    smoothProgress,
    [0, 0.25, 0.5, 0.75, 1],
    shouldReduceMotion ? [0, 0, 0, 0, 0] : [4, 0.5, -2.5, 1.5, 0]
  );
  const stageRotateY = useTransform(
    smoothProgress,
    [0, 0.25, 0.5, 0.75, 1],
    shouldReduceMotion ? [0, 0, 0, 0, 0] : [-6, -2, 3.2, -1.8, 0]
  );
  const stageScale = useTransform(
    smoothProgress,
    [0, 0.14, 0.5, 0.85, 1],
    shouldReduceMotion ? [1, 1, 1, 1, 1] : [0.955, 1, 0.985, 1, 0.99]
  );
  const stageY = useTransform(
    smoothProgress,
    [0, 0.5, 1],
    shouldReduceMotion ? [0, 0, 0] : [18, -6, 4]
  );

  // Explicit per-chapter copy crossfades (no hooks inside loops)
  const copy0Opacity = useTransform(smoothProgress, [0, 0.19, 0.25], [1, 1, 0]);
  const copy0Y = useTransform(
    smoothProgress,
    [0, 0.19, 0.25],
    shouldReduceMotion ? [0, 0, 0] : [0, 0, -24]
  );

  const copy1Opacity = useTransform(
    smoothProgress,
    [0.21, 0.28, 0.46, 0.52],
    [0, 1, 1, 0]
  );
  const copy1Y = useTransform(
    smoothProgress,
    [0.21, 0.28, 0.46, 0.52],
    shouldReduceMotion ? [0, 0, 0, 0] : [24, 0, 0, -24]
  );

  const copy2Opacity = useTransform(
    smoothProgress,
    [0.48, 0.55, 0.72, 0.78],
    [0, 1, 1, 0]
  );
  const copy2Y = useTransform(
    smoothProgress,
    [0.48, 0.55, 0.72, 0.78],
    shouldReduceMotion ? [0, 0, 0, 0] : [24, 0, 0, -24]
  );

  const copy3Opacity = useTransform(smoothProgress, [0.74, 0.81, 1], [0, 1, 1]);
  const copy3Y = useTransform(
    smoothProgress,
    [0.74, 0.81, 1],
    shouldReduceMotion ? [0, 0, 0] : [24, 0, 0]
  );

  // Explicit per-scene visual panel crossfades + scale/blur depth
  const panel0Opacity = useTransform(smoothProgress, [0, 0.19, 0.26], [1, 1, 0]);
  const panel0Scale = useTransform(
    smoothProgress,
    [0, 0.26],
    shouldReduceMotion ? [1, 1] : [1, 0.96]
  );
  const panel0Y = useTransform(
    smoothProgress,
    [0, 0.26],
    shouldReduceMotion ? [0, 0] : [0, -18]
  );

  const panel1Opacity = useTransform(
    smoothProgress,
    [0.20, 0.28, 0.46, 0.53],
    [0, 1, 1, 0]
  );
  const panel1Scale = useTransform(
    smoothProgress,
    [0.20, 0.28, 0.53],
    shouldReduceMotion ? [1, 1, 1] : [0.96, 1, 0.96]
  );
  const panel1Y = useTransform(
    smoothProgress,
    [0.20, 0.28, 0.46, 0.53],
    shouldReduceMotion ? [0, 0, 0, 0] : [20, 0, 0, -18]
  );

  // Animated progress bars in Chapter 2
  const barAnalystScale = useTransform(
    smoothProgress,
    [0.22, 0.36],
    shouldReduceMotion ? [1, 1] : [0.08, 1]
  );
  const barSentimentScale = useTransform(
    smoothProgress,
    [0.25, 0.39],
    shouldReduceMotion ? [1, 1] : [0.08, 1]
  );
  const barMomentumScale = useTransform(
    smoothProgress,
    [0.28, 0.42],
    shouldReduceMotion ? [1, 1] : [0.08, 1]
  );

  const panel2Opacity = useTransform(
    smoothProgress,
    [0.47, 0.55, 0.72, 0.79],
    [0, 1, 1, 0]
  );
  const panel2Scale = useTransform(
    smoothProgress,
    [0.47, 0.55, 0.79],
    shouldReduceMotion ? [1, 1, 1] : [0.96, 1, 0.96]
  );

  // Staggered vertical parallax offsets for the 3 floating news cards
  const newsCard1Y = useTransform(
    smoothProgress,
    [0.47, 0.64, 0.80],
    shouldReduceMotion ? [0, 0, 0] : [22, 0, -14]
  );
  const newsCard2Y = useTransform(
    smoothProgress,
    [0.47, 0.64, 0.80],
    shouldReduceMotion ? [0, 0, 0] : [42, 0, -24]
  );
  const newsCard3Y = useTransform(
    smoothProgress,
    [0.47, 0.64, 0.80],
    shouldReduceMotion ? [0, 0, 0] : [64, 0, -34]
  );

  const panel3Opacity = useTransform(smoothProgress, [0.73, 0.81, 1], [0, 1, 1]);
  const panel3Scale = useTransform(
    smoothProgress,
    [0.73, 0.81, 1],
    shouldReduceMotion ? [1, 1, 1] : [0.96, 1, 1]
  );
  const panel3Y = useTransform(
    smoothProgress,
    [0.73, 0.81, 1],
    shouldReduceMotion ? [0, 0, 0] : [20, 0, 0]
  );

  const copyMotions = [
    { opacity: copy0Opacity, y: copy0Y },
    { opacity: copy1Opacity, y: copy1Y },
    { opacity: copy2Opacity, y: copy2Y },
    { opacity: copy3Opacity, y: copy3Y },
  ];
  const barScales = [barAnalystScale, barSentimentScale, barMomentumScale];
  const newsCardYs = [newsCard1Y, newsCard2Y, newsCard3Y];

  const liveIndices = indices && indices.length > 0 ? indices : FALLBACK_INDICES;
  const hasLiveIndices = Boolean(indices && indices.length > 0);
  const liveNews =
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

  const mobileReveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <section
      id="methodik"
      ref={storyRef}
      aria-label="Produkt-Storytelling und Scoring-Methodik"
      className="full-bleed relative scroll-mt-16"
    >
      {/* ---------------- DESKTOP: Pinned Sticky 4-Chapter Scrollytelling ---------------- */}
      <div className="hidden h-[380vh] lg:block">
        <div className="sticky top-16 flex h-[calc(100svh-4rem)] items-center overflow-x-clip">
          {/* Dynamic ambient volumetric background wash */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: useTransform(
                [glowX, glowY],
                ([x, y]) =>
                  `radial-gradient(640px circle at ${x} ${y}, rgba(16, 185, 129, 0.11), transparent 70%)`
              ),
            }}
          />

          <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-12 px-8">
            {/* Left Column: Chapter Rail + Crossfading Editorial Copy */}
            <div className="col-span-5 flex gap-7">
              {/* Vertical progress hairline & chapter buttons */}
              <div className="flex flex-col items-start gap-5 pt-1">
                <div className="relative h-24 w-px bg-line">
                  <motion.div
                    className="h-full w-full origin-top bg-brand"
                    style={{ scaleY: smoothProgress }}
                  />
                </div>
                <nav aria-label="Story-Kapitel" className="flex flex-col gap-3">
                  {CHAPTERS.map((ch, idx) => {
                    const isActive = activeChapter === idx;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => scrollToChapter(idx)}
                        aria-current={isActive ? "step" : undefined}
                        className={`group flex items-center gap-2 text-left font-mono text-[11px] transition ${
                          isActive
                            ? "text-brand"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <span className="tabular-nums">{ch.id}</span>
                        <span
                          className={`h-px transition-all ${
                            isActive
                              ? "w-4 bg-brand"
                              : "w-2 bg-line-strong group-hover:w-3"
                          }`}
                        />
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Crossfading copy stack */}
              <div className="relative min-h-[300px] flex-1">
                {CHAPTERS.map((ch, idx) => {
                  const isActive = activeChapter === idx;
                  const motionStyle = copyMotions[idx];
                  return (
                    <motion.div
                      key={ch.id}
                      style={{
                        opacity: motionStyle.opacity,
                        y: motionStyle.y,
                        pointerEvents: isActive ? "auto" : "none",
                      }}
                      aria-hidden={!isActive}
                      className="absolute inset-x-0 top-0 space-y-5"
                    >
                      <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-brand">
                        {ch.eyebrow}
                      </p>
                      <h2 className="text-3xl font-semibold tracking-[-0.025em] text-ink xl:text-4xl xl:leading-[1.12]">
                        {ch.title}
                      </h2>
                      <p className="text-sm leading-relaxed text-ink-secondary xl:text-base">
                        {ch.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <Link
                          href={ch.primaryCta.href}
                          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
                        >
                          {ch.primaryCta.label}
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        {ch.secondaryCta && (
                          <Link
                            href={user ? "/watchlist" : ch.secondaryCta.href}
                            className="rounded-xl border border-line bg-surface/80 px-4 py-2.5 text-sm font-semibold text-ink backdrop-blur-sm transition hover:border-line-strong hover:bg-elevated"
                          >
                            {user ? "Zur Watchlist" : ch.secondaryCta.label}
                          </Link>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Floating 3D-Perspective Glassmorphism App Stage */}
            <div className="col-span-7" style={{ perspective: 1200 }}>
              <motion.div
                style={{
                  rotateX: stageRotateX,
                  rotateY: stageRotateY,
                  scale: stageScale,
                  y: stageY,
                  transformStyle: "preserve-3d",
                }}
                className="relative overflow-hidden rounded-2xl border border-black/[0.08] bg-white/82 shadow-[0_28px_80px_-24px_rgba(15,23,42,0.18)] backdrop-blur-2xl dark:border-white/[0.09] dark:bg-[#11151D]/82 dark:shadow-[0_32px_96px_-24px_rgba(0,0,0,0.78)]"
              >
                {/* Top specular 1px hairline highlight */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/20"
                />

                {/* Minimal editorial window chrome */}
                <div className="flex items-center justify-between border-b border-line/80 px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex gap-1.5" aria-hidden="true">
                      <span className="h-2 w-2 rounded-full bg-line-strong" />
                      <span className="h-2 w-2 rounded-full bg-line-strong" />
                      <span className="h-2 w-2 rounded-full bg-line-strong" />
                    </span>
                    <span className="text-xs font-semibold tracking-tight text-ink">
                      MarketPulse
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {CHAPTERS[activeChapter]?.route ?? "/market"}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    15 Min. TTL
                  </span>
                </div>

                {/* Crossfading 4-chapter inner stage */}
                <div className="relative h-[430px] overflow-hidden p-6">
                  {/* Scene 1: Live Markets */}
                  <motion.div
                    style={{
                      opacity: panel0Opacity,
                      scale: panel0Scale,
                      y: panel0Y,
                      pointerEvents: activeChapter === 0 ? "auto" : "none",
                    }}
                    aria-hidden={activeChapter !== 0}
                    className="absolute inset-6"
                  >
                    <MarketPreviewPanel
                      indices={liveIndices}
                      isLive={hasLiveIndices}
                      updatedAt={updatedAt}
                    />
                  </motion.div>

                  {/* Scene 2: Transparent Scoring (0–100) */}
                  <motion.div
                    style={{
                      opacity: panel1Opacity,
                      scale: panel1Scale,
                      y: panel1Y,
                      pointerEvents: activeChapter === 1 ? "auto" : "none",
                    }}
                    aria-hidden={activeChapter !== 1}
                    className="absolute inset-6 flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-line pb-3">
                        <p className="text-sm font-semibold text-ink">
                          Score-Aufschlüsselung (0–100 Punkte)
                        </p>
                        <span className="font-mono text-[11px] text-brand">
                          45 / 30 / 25
                        </span>
                      </div>

                      <div className="space-y-3.5">
                        {SCORE_PILLARS.map((pillar, i) => (
                          <div key={pillar.key} className="space-y-1">
                            <div className="flex items-baseline justify-between gap-2 text-xs">
                              <span className="font-semibold text-ink">
                                {pillar.label}
                              </span>
                              <span className="font-mono font-semibold text-brand tabular-nums">
                                {pillar.weight} %
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                              <motion.div
                                className="h-full origin-left rounded-full bg-brand"
                                style={{
                                  width: `${pillar.weight}%`,
                                  scaleX: barScales[i],
                                }}
                              />
                            </div>
                            <p className="text-[11px] text-ink-muted">
                              {pillar.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-line pt-3.5">
                      <div className="grid grid-cols-2 gap-2">
                        {SIGNAL_SCALE.map((tier) => (
                          <div
                            key={tier.signal}
                            className="flex items-center justify-between gap-2 rounded-lg bg-elevated/60 px-2.5 py-1.5"
                          >
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tier.badgeClass}`}
                            >
                              {tier.signal}
                            </span>
                            <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                              {tier.range}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] leading-relaxed text-ink-muted">
                        Fehlende Datenpunkte werden automatisch proportional auf 100 % umgewichtet.
                      </p>
                    </div>
                  </motion.div>

                  {/* Scene 3: Curated News Sentiment with Staggered Parallax */}
                  <motion.div
                    style={{
                      opacity: panel2Opacity,
                      scale: panel2Scale,
                      pointerEvents: activeChapter === 2 ? "auto" : "none",
                    }}
                    aria-hidden={activeChapter !== 2}
                    className="absolute inset-6 space-y-3.5"
                  >
                    <div className="flex items-center justify-between border-b border-line pb-3">
                      <p className="text-sm font-semibold text-ink">
                        Kuratierte Markt-Schlagzeilen
                      </p>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {hasLiveNews ? "Live-Feed" : "Editorial-Vorschau"}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {liveNews.map((item, i) => {
                        const style = SENTIMENT_STYLES[item.sentiment_label];
                        return (
                          <motion.article
                            key={`${item.title}-${i}`}
                            style={{ y: newsCardYs[i] }}
                            className="rounded-xl border border-line/80 bg-surface/90 p-4 shadow-sm backdrop-blur-sm"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-medium text-ink-muted">
                                {item.publisher}
                              </span>
                              <div className="flex items-center gap-2">
                                {item.related_ticker && (
                                  <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
                                    {item.related_ticker}
                                  </span>
                                )}
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.cls}`}
                                >
                                  {style.label} · {Math.round(item.sentiment_score)}
                                </span>
                              </div>
                            </div>
                            <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-ink">
                              {item.title}
                            </h3>
                          </motion.article>
                        );
                      })}
                    </div>
                  </motion.div>

                  {/* Scene 4: Personal Watchlist & Sync */}
                  <motion.div
                    style={{
                      opacity: panel3Opacity,
                      scale: panel3Scale,
                      y: panel3Y,
                      pointerEvents: activeChapter === 3 ? "auto" : "none",
                    }}
                    aria-hidden={activeChapter !== 3}
                    className="absolute inset-6"
                  >
                    <WatchlistPreviewPanel
                      tickers={tickers}
                      syncMode={syncMode}
                      isAuthenticated={Boolean(user)}
                    />
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------- MOBILE & TABLET: Clean Sequential Vertical Flow ---------------- */}
      <div className="mx-auto max-w-3xl space-y-12 px-4 py-14 sm:px-6 lg:hidden">
        {CHAPTERS.map((ch, idx) => (
          <motion.div key={ch.id} {...mobileReveal} className="space-y-5">
            <div className="space-y-2.5">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-brand">
                {ch.eyebrow}
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                {ch.title}
              </h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                {ch.description}
              </p>
            </div>

            <div className="rounded-2xl border border-line bg-surface/85 p-5 backdrop-blur-xl sm:p-6">
              {idx === 0 && (
                <MarketPreviewPanel
                  indices={liveIndices}
                  isLive={hasLiveIndices}
                  updatedAt={updatedAt}
                />
              )}

              {idx === 1 && (
                <div className="space-y-5">
                  <div className="space-y-4">
                    {SCORE_PILLARS.map((pillar) => (
                      <div key={pillar.key} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-ink">
                            {pillar.label}
                          </span>
                          <span className="font-mono font-semibold text-brand tabular-nums">
                            {pillar.weight} %
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${pillar.weight}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-ink-muted">
                          {pillar.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2 border-t border-line pt-4 sm:grid-cols-2">
                    {SIGNAL_SCALE.map((tier) => (
                      <div
                        key={tier.signal}
                        className="flex items-center justify-between gap-2 rounded-lg bg-elevated/60 px-3 py-2"
                      >
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tier.badgeClass}`}
                        >
                          {tier.signal}
                        </span>
                        <span className="text-[11px] text-ink-secondary">
                          {tier.meaning}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Fehlende Datenpunkte werden automatisch proportional auf 100 % umgewichtet.
                  </p>
                </div>
              )}

              {idx === 2 && (
                <div className="space-y-3">
                  {liveNews.map((item, i) => {
                    const style = SENTIMENT_STYLES[item.sentiment_label];
                    return (
                      <article
                        key={`${item.title}-${i}`}
                        className="border-b border-line pb-3 last:border-b-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-ink-muted">{item.publisher}</span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.cls}`}
                          >
                            {style.label} · {Math.round(item.sentiment_score)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold leading-snug text-ink">
                          {item.title}
                        </h3>
                      </article>
                    );
                  })}
                </div>
              )}

              {idx === 3 && (
                <WatchlistPreviewPanel
                  tickers={tickers}
                  syncMode={syncMode}
                  isAuthenticated={Boolean(user)}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={ch.primaryCta.href}
                className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
              >
                {ch.primaryCta.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {ch.secondaryCta && (
                <Link
                  href={user ? "/watchlist" : ch.secondaryCta.href}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-elevated"
                >
                  {user ? "Zur Watchlist" : ch.secondaryCta.label}
                </Link>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
