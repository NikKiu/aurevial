"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  Activity,
  ArrowRight,
  Cloud,
  HardDrive,
  Info,
  Scale,
  Star,
} from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { formatIndexPoints, formatPercent, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { getIntlLocale, interpolate } from "@/locales";
import {
  VerticalTradeAxis,
  sampleVerticalAxisX,
} from "./VerticalTradeAxis";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface VerticalChartJourneyProps {
  indices: IndexQuote[] | null;
  news: NewsItem[] | null;
  updatedAt: string | null;
}

const STATION_IDS = ["station-1", "methodik", "station-3", "station-4"] as const;

const BG_LAYER_CLASSES = [
  "landing-bg-layer landing-bg-market",
  "landing-bg-layer landing-bg-scoring",
  "landing-bg-layer landing-bg-news",
  "landing-bg-layer landing-bg-start",
] as const;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const PRIMARY_BTN = `inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-ink shadow-sm transition hover:-translate-y-0.5 hover:bg-brand-hover ${FOCUS_RING}`;

const SECONDARY_BTN = `editorial-surface inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-ink transition hover:-translate-y-0.5 hover:bg-elevated ${FOCUS_RING}`;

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

const WORKED_EXAMPLE = [
  { key: "analyst" as const, raw: 82, weight: 0.45, contribution: 36.9 },
  { key: "sentiment" as const, raw: 70, weight: 0.3, contribution: 21.0 },
  { key: "momentum" as const, raw: 76, weight: 0.25, contribution: 19.0 },
] as const;

const SIGNAL_MATRIX = [
  {
    range: "75–100",
    signal: "Strong Buy",
    descKey: "strongBuy" as const,
    badgeClass: "bg-positive-soft text-positive",
    accentBar: "bg-positive",
  },
  {
    range: "60–74",
    signal: "Watch",
    descKey: "watch" as const,
    badgeClass: "bg-brand-soft text-brand",
    accentBar: "bg-brand",
  },
  {
    range: "40–59",
    signal: "Hold",
    descKey: "hold" as const,
    badgeClass: "bg-amber-500/12 text-amber-800 dark:text-amber-300",
    accentBar: "bg-amber-500",
  },
  {
    range: "0–39",
    signal: "Avoid",
    descKey: "avoid" as const,
    badgeClass: "bg-negative-soft text-negative",
    accentBar: "bg-negative",
  },
] as const;

const FALLBACK_NEWS: {
  publisher: string;
  language: "de" | "en" | "ru";
  related_ticker: string | null;
  sentiment_label: "positive" | "neutral" | "negative";
  sentiment_score: number;
}[] = [
  {
    publisher: "Reuters Markets",
    language: "en",
    related_ticker: "NVDA",
    sentiment_label: "positive",
    sentiment_score: 81,
  },
  {
    publisher: "Handelsblatt",
    language: "de",
    related_ticker: "SAP.DE",
    sentiment_label: "neutral",
    sentiment_score: 54,
  },
  {
    publisher: "Kommersant",
    language: "ru",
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
  positive: "bg-positive-soft text-positive",
  neutral: "bg-amber-500/12 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  negative: "bg-negative-soft text-negative",
} as const;

const LANG_BADGE = {
  de: "bg-brand-soft text-brand",
  en: "bg-sky-500/12 text-sky-900 dark:bg-sky-500/18 dark:text-sky-200",
  ru: "bg-amber-500/14 text-amber-900 dark:bg-amber-500/18 dark:text-amber-200",
} as const;

function StationEyebrow({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-brand" />
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
        {text}
      </p>
    </div>
  );
}

/** Central desktop station node with horizontal connector line docking to left or right column. */
function AxisStationNode({
  index,
  side,
  label,
  nodeRef,
}: {
  index: number;
  side: "left" | "right";
  label: string;
  nodeRef: (el: HTMLDivElement | null) => void;
}) {
  const num = String(index + 1).padStart(2, "0");
  return (
    <div
      ref={nodeRef}
      data-node-active={index === 0 ? "true" : "false"}
      aria-hidden="true"
      className="group relative hidden h-full w-[112px] items-center justify-center lg:flex"
    >
      {/* Horizontal 1px connector arm toward the primary focal card */}
      <span
        className={`absolute top-1/2 h-px w-12 -translate-y-1/2 bg-line-strong transition-colors duration-300 group-data-[node-active=true]:bg-brand ${
          side === "left" ? "left-0" : "right-0"
        }`}
      />
      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface font-mono text-[11px] font-bold text-ink-muted shadow-xs transition-[border-color,color,transform] duration-300 group-data-[node-active=true]:scale-110 group-data-[node-active=true]:border-brand group-data-[node-active=true]:text-brand">
          {num}
        </span>
        <span className="rounded bg-canvas/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted transition-colors duration-300 group-data-[node-active=true]:text-brand">
          {label}
        </span>
      </div>
    </div>
  );
}

/** Mobile left-edge milestone dot synced with the slim vertical progress track. */
function MobileAxisDot({
  index,
  dotRef,
}: {
  index: number;
  dotRef: (el: HTMLSpanElement | null) => void;
}) {
  return (
    <span
      ref={dotRef}
      data-node-active={index === 0 ? "true" : "false"}
      aria-hidden="true"
      className="absolute left-3.5 top-7 z-10 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-line-strong bg-canvas transition-colors duration-300 data-[node-active=true]:border-brand data-[node-active=true]:bg-brand lg:hidden"
    />
  );
}

function HeroMiniTerminal({
  leadIndex,
  hasLiveData,
}: {
  leadIndex: IndexQuote;
  hasLiveData: boolean;
}) {
  const { locale, t } = useTranslation();
  const values =
    leadIndex.sparkline && leadIndex.sparkline.length >= 2
      ? leadIndex.sparkline
      : [19950, 20020, 20110, 20080, 20210, 20330, 20480];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 360;
  const h = 132;
  const padY = 12;

  const coords = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - padY - ((v - min) / range) * (h - padY * 2);
    return { x, y };
  });
  const linePath = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L ")}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
  const lastPt = coords[coords.length - 1];
  const pos = (leadIndex.change_percent ?? 0) >= 0;
  const strokeColor = pos ? "var(--positive)" : "var(--negative)";

  return (
    <SpotlightCard className="rounded-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-3.5">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-secondary">
            {t.landing.heroTerminal.badge}
          </span>
        </div>
        <span className="rounded-full bg-elevated px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
          {formatCurrencyCode(leadIndex.currency)}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            {leadIndex.name} · {leadIndex.symbol}
          </p>
          <p className="mt-0.5 font-mono text-3xl font-bold tracking-tight text-ink tabular-nums">
            {leadIndex.price !== null
              ? formatIndexPoints(leadIndex.price, locale)
              : "—"}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
              pos ? "bg-positive-soft text-positive" : "bg-negative-soft text-negative"
            }`}
          >
            {formatPercent(leadIndex.change_percent, true, 2, locale)}
          </span>
          <MarketStatusBadge
            symbol={leadIndex.symbol}
            region={leadIndex.region}
            serverStatus={leadIndex.market_status}
            compact
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl bg-elevated/55 p-3">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-ink-muted">
          <span>{t.landing.heroTerminal.benchmarkLabel}</span>
          <span className="font-mono">{hasLiveData ? t.common.live : t.common.preview}</span>
        </div>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="h-28 w-full sm:h-32"
        >
          <defs>
            <linearGradient id="mp-hero-term-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[32, 66, 100].map((y) => (
            <line
              key={y}
              x1={0}
              y1={y}
              x2={w}
              y2={y}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              className="text-slate-900/[0.06] dark:text-white/[0.07]"
            />
          ))}
          <path d={areaPath} fill="url(#mp-hero-term-grad)" />
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={lastPt.x} cy={lastPt.y} r={4} fill={strokeColor} />
        </svg>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl bg-elevated/70 px-2 py-2.5">
          <p className="font-mono text-sm font-bold text-positive tabular-nums">77</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-ink-secondary">
            {t.landing.heroTerminal.scoreLabel}
          </p>
        </div>
        <div className="rounded-xl bg-elevated/70 px-2 py-2.5">
          <p className="font-mono text-sm font-bold text-ink tabular-nums">5</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-ink-secondary">
            {t.landing.heroTerminal.indicesLabel}
          </p>
        </div>
        <div className="rounded-xl bg-elevated/70 px-2 py-2.5">
          <p className="font-mono text-xs font-bold leading-5 text-brand">DE · EN · RU</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-ink-secondary">
            {t.landing.heroTerminal.newsLabel}
          </p>
        </div>
      </div>
    </SpotlightCard>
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

  return (
    <SpotlightCard className="rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {t.landing.indexCardTitle}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-ink-secondary">
            {hasLiveData && updatedAt
              ? interpolate(t.landing.indexCardLive, {
                  time: formatTimestamp(updatedAt, locale),
                })
              : t.landing.indexCardPreview}
          </p>
        </div>
        <span className="rounded-md bg-elevated px-2 py-1 font-mono text-xs font-semibold text-ink-secondary">
          EUR / USD
        </span>
      </div>

      <ul className="divide-y divide-line/60">
        {indices.slice(0, 5).map((idx) => {
          const positive = (idx.change_percent ?? 0) >= 0;
          const hasPrice = idx.price !== null;
          return (
            <li
              key={idx.symbol}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {idx.name}
                  </span>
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
                  filled
                  className="h-8 w-16"
                />
              </div>

              <div className="shrink-0 text-right font-mono tabular-nums">
                <p className="text-sm font-semibold text-ink">
                  {hasPrice ? formatIndexPoints(idx.price, locale) : "—"}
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
                      ? "text-positive"
                      : "text-negative"
                  }`}
                >
                  {hasPrice
                    ? formatPercent(idx.change_percent, true, 2, locale)
                    : t.common.notAvailable}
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
  const { t } = useTranslation();
  const displayTickers =
    tickers.length > 0 ? tickers.slice(0, 4) : ["AAPL", "SAP.DE", "NVDA", "MSFT"];
  const isExample = tickers.length === 0;

  return (
    <SpotlightCard className="rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {isExample
              ? t.landing.watchlistPreviewTitle
              : t.landing.watchlistUserTitle}
          </h3>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {syncMode === "supabase"
              ? t.landing.watchlistSyncCloud
              : t.landing.watchlistSyncLocal}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-2.5 py-1 text-xs font-medium text-ink-secondary">
          {syncMode === "supabase" ? (
            <>
              <Cloud className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Supabase &amp; RLS
            </>
          ) : (
            <>
              <HardDrive
                className="h-3.5 w-3.5 text-ink-secondary"
                aria-hidden="true"
              />
              localStorage
            </>
          )}
        </span>
      </div>

      <ul className="divide-y divide-line/60">
        {displayTickers.map((symbol) => {
          const meta = FALLBACK_WATCHLIST_META[symbol];
          const currency =
            meta?.currency || (symbol.endsWith(".DE") ? "EUR" : "USD");
          return (
            <li
              key={symbol}
              className="flex items-center justify-between gap-3 py-2.5"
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
                  <span className="rounded-md bg-positive-soft px-2 py-0.5 text-sm font-semibold text-positive">
                    {meta.score}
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

      <p className="mt-3 border-t border-line/70 pt-3 text-xs leading-relaxed text-ink-secondary">
        {isAuthenticated
          ? t.landing.watchlistFooterAuth
          : t.landing.watchlistFooterGuest}
      </p>
    </SpotlightCard>
  );
}

export function VerticalChartJourney({
  indices,
  news,
  updatedAt,
}: VerticalChartJourneyProps) {
  const { locale, t } = useTranslation();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const journeyRef = useRef<HTMLDivElement | null>(null);
  const spineRef = useRef<HTMLDivElement | null>(null);
  const drawPathRef = useRef<SVGPathElement | null>(null);
  const beaconRef = useRef<HTMLDivElement | null>(null);
  const mobileProgressRef = useRef<HTMLDivElement | null>(null);
  const bgLayerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const desktopNodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileDotRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Single GSAP ScrollTrigger engine for vertical trade chart (zero horizontal pinning, zero setState on scroll).
  useGSAP(
    () => {
      const journey = journeyRef.current;
      const drawPath = drawPathRef.current;
      const beacon = beaconRef.current;
      const spine = spineRef.current;
      const mobileProgress = mobileProgressRef.current;
      const layers = bgLayerRefs.current;
      if (!journey) return undefined;

      const mm = gsap.matchMedia();

      const setStationActive = (targetIdx: number) => {
        desktopNodeRefs.current.forEach((node, idx) => {
          if (node) node.dataset.nodeActive = idx <= targetIdx ? "true" : "false";
        });
        mobileDotRefs.current.forEach((dot, idx) => {
          if (dot) dot.dataset.nodeActive = idx <= targetIdx ? "true" : "false";
        });
        layers.forEach((layer, idx) => {
          if (!layer) return;
          gsap.to(layer, {
            opacity: idx === targetIdx ? 1 : 0,
            duration: 0.5,
            ease: "power2.out",
            overwrite: "auto",
          });
        });
      };

      // Desktop (>= 1024px): scrub vertical SVG trade line strokeDashoffset + GPU beacon
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        layers.forEach((layer, idx) => {
          if (layer) gsap.set(layer, { opacity: idx === 0 ? 1 : 0 });
        });

        let totalLen = 1800;
        if (drawPath) {
          totalLen = drawPath.getTotalLength();
          gsap.set(drawPath, {
            strokeDasharray: totalLen,
            strokeDashoffset: totalLen,
          });
        }

        let spineHeight = spine?.clientHeight || 1600;

        const updateBeacon = (progress: number) => {
          if (!beacon) return;
          const x = sampleVerticalAxisX(progress);
          const y = progress * spineHeight;
          beacon.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        };

        updateBeacon(0);

        const proxy = { p: 0 };
        gsap.to(proxy, {
          p: 1,
          ease: "none",
          onUpdate: () => {
            if (drawPath) {
              drawPath.style.strokeDashoffset = `${(totalLen * (1 - proxy.p)).toFixed(2)}`;
            }
            updateBeacon(proxy.p);
          },
          scrollTrigger: {
            trigger: journey,
            start: "top 68%",
            end: "bottom 58%",
            scrub: 0.6,
            invalidateOnRefresh: true,
            onRefresh: () => {
              spineHeight = spine?.clientHeight || 1600;
              updateBeacon(proxy.p);
            },
          },
        });

        STATION_IDS.forEach((id, index) => {
          const el = document.getElementById(id);
          if (!el) return;
          ScrollTrigger.create({
            trigger: el,
            start: "top 62%",
            end: "bottom 38%",
            onEnter: () => setStationActive(index),
            onEnterBack: () => setStationActive(index),
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-station-reveal]").forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.55,
              ease: "power2.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: el,
                start: "top 88%",
                once: true,
              },
            }
          );
        });
      });

      // Mobile (< 1024px): slim left-edge vertical progress line (GPU scaleY) + native vertical flow
      mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
        layers.forEach((layer, idx) => {
          if (layer) gsap.set(layer, { opacity: idx === 0 ? 1 : 0 });
        });

        if (mobileProgress) {
          gsap.fromTo(
            mobileProgress,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: "none",
              scrollTrigger: {
                trigger: journey,
                start: "top 70%",
                end: "bottom 65%",
                scrub: 0.5,
              },
            }
          );
        }

        STATION_IDS.forEach((id, index) => {
          const el = document.getElementById(id);
          if (!el) return;
          ScrollTrigger.create({
            trigger: el,
            start: "top 62%",
            end: "bottom 38%",
            onEnter: () => setStationActive(index),
            onEnterBack: () => setStationActive(index),
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-station-reveal]").forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.45,
              ease: "power2.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: el,
                start: "top 90%",
                once: true,
              },
            }
          );
        });
      });

      // Reduced motion: chart fully drawn and all stations immediately visible
      mm.add("(prefers-reduced-motion: reduce)", () => {
        layers.forEach((layer, idx) => {
          if (layer) gsap.set(layer, { opacity: idx === 0 ? 1 : 0 });
        });
        if (drawPath) {
          gsap.set(drawPath, { strokeDasharray: "none", strokeDashoffset: 0 });
        }
        if (mobileProgress) {
          gsap.set(mobileProgress, { scaleY: 1 });
        }
        desktopNodeRefs.current.forEach((node) => {
          if (node) node.dataset.nodeActive = "true";
        });
        mobileDotRefs.current.forEach((dot) => {
          if (dot) dot.dataset.nodeActive = "true";
        });
        gsap.utils.toArray<HTMLElement>("[data-station-reveal]").forEach((el) => {
          gsap.set(el, { opacity: 1, y: 0 });
        });
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  // Support direct anchor links to /#methodik
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.location.hash === "#methodik") {
      const timer = window.setTimeout(() => {
        const target = document.getElementById("methodik");
        if (!target) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 84);
        window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
      }, 150);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  const intlLocale = getIntlLocale(locale);
  const formatNum = (val: number, decimals = 1) =>
    val.toLocaleString(intlLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const effectiveIndices =
    indices && indices.length > 0 ? indices : FALLBACK_INDICES;
  const hasLiveIndices = Boolean(indices && indices.length > 0);
  const leadIndex =
    effectiveIndices.find((idx) => idx.symbol === "^GDAXI") ?? effectiveIndices[0];

  const localizedFallbackNews = [
    { ...FALLBACK_NEWS[0], title: t.landing.s3FallbackNews.n1Title },
    { ...FALLBACK_NEWS[1], title: t.landing.s3FallbackNews.n2Title },
    { ...FALLBACK_NEWS[2], title: t.landing.s3FallbackNews.n3Title },
  ];
  const effectiveNews =
    news && news.length >= 3
      ? news.slice(0, 3).map((item, i) => ({
          title: item.title,
          publisher: item.publisher,
          language: FALLBACK_NEWS[i]?.language ?? "en",
          related_ticker: item.related_ticker,
          sentiment_label: item.sentiment_label,
          sentiment_score: item.sentiment_score,
        }))
      : localizedFallbackNews;
  const hasLiveNews = Boolean(news && news.length >= 3);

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
  const exampleLabels = {
    analyst: t.landing.scoring.exampleAnalyst,
    sentiment: t.landing.scoring.exampleSentiment,
    momentum: t.landing.scoring.exampleMomentum,
  };
  const sentimentLabelMap = {
    positive: t.sentiment.positive,
    neutral: t.sentiment.neutral,
    negative: t.sentiment.risk,
  };
  const pctSuffix = locale === "en" ? "%" : " %";

  return (
    <div
      ref={rootRef}
      className="full-bleed relative overflow-x-clip bg-canvas text-ink"
    >
      {/* Subtle sticky thematic radial-gradient ambient crossfade (pure GPU opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-x-clip"
      >
        <div className="sticky top-16 h-[calc(100svh-4rem)] w-full overflow-hidden">
          {BG_LAYER_CLASSES.map((cls, idx) => (
            <div
              key={cls}
              ref={(el) => {
                bgLayerRefs.current[idx] = el;
              }}
              style={{ opacity: idx === 0 ? 1 : 0 }}
              className={cls}
            />
          ))}
        </div>
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* ---------- BALANCED ASYMMETRIC HERO ---------- */}
        <section
          id="station-0"
          aria-label={t.landing.heroAria}
          className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-24 lg:pt-12"
        >
          <div className="space-y-6 lg:col-span-7">
            <p className="editorial-surface inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
              {t.landing.eyebrow}
            </p>

            <h1 className="text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
              <span className="hidden sm:inline">
                {t.landing.headlineLine1}
                <br />
                {t.landing.headlineLine2}
              </span>
              <span className="sm:hidden">{t.landing.headlineMobile}</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              {t.landing.subline}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link id="hero-cta-market" href="/market" className={PRIMARY_BTN}>
                {t.landing.ctaMarket}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link id="hero-cta-news" href="/news" className={SECONDARY_BTN}>
                {t.landing.ctaNews}
              </Link>
            </div>

            {/* Compact Live Index Ribbon */}
            <div
              aria-label={t.landing.indexPillAria}
              className="editorial-surface inline-flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl px-4 py-3 text-xs sm:text-sm"
            >
              {effectiveIndices.slice(0, 3).map((idx) => {
                const pos = (idx.change_percent ?? 0) >= 0;
                return (
                  <div key={idx.symbol} className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-semibold text-ink">{idx.name}</span>
                    <span className="font-mono font-medium text-ink-secondary">
                      {idx.price !== null ? formatIndexPoints(idx.price, locale) : "—"}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        pos ? "text-positive" : "text-negative"
                      }`}
                    >
                      {formatPercent(idx.change_percent, true, 2, locale)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroMiniTerminal leadIndex={leadIndex} hasLiveData={hasLiveIndices} />
          </div>
        </section>

        {/* ---------- VERTICAL SCROLL-COUPLED TRADE-CHART JOURNEY ---------- */}
        <div
          ref={journeyRef}
          className="relative mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28"
        >
          {/* Desktop dedicated center trade-chart spine */}
          <VerticalTradeAxis
            spineRef={spineRef}
            drawPathRef={drawPathRef}
            beaconRef={beaconRef}
          />

          {/* Mobile slim left-edge vertical progress line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 left-[1.85rem] top-4 w-[2px] bg-line lg:hidden"
          >
            <div
              ref={mobileProgressRef}
              style={{ transform: "scaleY(0)" }}
              className="h-full w-full origin-top bg-brand will-change-transform"
            />
          </div>

          <div className="space-y-16 lg:space-y-24">
            {/* ---------- STATION 01: LIVE-MARKTÜBERBLICK (LEFT copy · RIGHT card) ---------- */}
            <section
              id={STATION_IDS[0]}
              aria-label={t.landing.stationAria.s1}
              className="relative grid grid-cols-1 items-center gap-6 pl-10 lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)] lg:gap-0 lg:pl-0"
            >
              <MobileAxisDot
                index={0}
                dotRef={(el) => {
                  mobileDotRefs.current[0] = el;
                }}
              />

              <div data-station-reveal className="space-y-4 lg:pr-6">
                <StationEyebrow text={t.landing.s1Eyebrow} />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                  {t.landing.s1Title}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {t.landing.s1Body}
                </p>
                <div className="pt-1">
                  <Link href="/market" className={PRIMARY_BTN}>
                    {t.landing.ctaMarket}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <AxisStationNode
                index={0}
                side="right"
                label="Markt"
                nodeRef={(el) => {
                  desktopNodeRefs.current[0] = el;
                }}
              />

              <div data-station-reveal className="lg:pl-6">
                <MarketListCard
                  indices={effectiveIndices}
                  hasLiveData={hasLiveIndices}
                  updatedAt={updatedAt}
                />
              </div>
            </section>

            {/* ---------- STATION 02: SCORING & KAUFEMPFEHLUNG (LEFT pillars/formula · RIGHT narrative/matrix) ---------- */}
            <section
              id={STATION_IDS[1]}
              aria-label={t.landing.stationAria.s2}
              className="relative grid grid-cols-1 items-start gap-6 pl-10 lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)] lg:gap-0 lg:pl-0"
            >
              <MobileAxisDot
                index={1}
                dotRef={(el) => {
                  mobileDotRefs.current[1] = el;
                }}
              />

              {/* LEFT: 3 Open Pillars + Visual Worked Formula + Automatic Redistribution */}
              <div
                data-station-reveal
                className="order-2 space-y-4 lg:order-1 lg:pr-6"
              >
                <SpotlightCard className="rounded-2xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
                    <h3 className="text-base font-semibold text-ink">
                      {t.landing.s2CardTitle}
                    </h3>
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-xs font-bold text-brand tabular-nums">
                      45 / 30 / 25
                    </span>
                  </div>

                  <div className="mt-4 space-y-4">
                    {localizedPillars.map((pillar) => (
                      <div key={pillar.key} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-semibold text-ink">{pillar.label}</span>
                          <span className="font-mono font-bold text-brand tabular-nums">
                            {pillar.weight}
                            {pctSuffix}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${pillar.weight}%` }}
                          />
                        </div>
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {pillar.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Visual Worked Formula Card */}
                  <div className="mt-6 rounded-xl border border-line bg-elevated/55 p-4">
                    <div className="flex items-center gap-2">
                      <Scale className="h-4 w-4 text-brand" aria-hidden="true" />
                      <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                        {t.landing.scoring.formulaTitle}
                      </h4>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">
                      {t.landing.scoring.formulaSubtitle}
                    </p>

                    <div className="mt-3.5 space-y-2 font-mono text-xs tabular-nums sm:text-[13px]">
                      {WORKED_EXAMPLE.map((row) => (
                        <div
                          key={row.key}
                          className="flex items-center justify-between gap-2 rounded-lg bg-surface/90 px-3 py-2"
                        >
                          <span className="font-sans font-medium text-ink">
                            {exampleLabels[row.key]}{" "}
                            <span className="font-mono text-ink-secondary">
                              {row.raw} × {formatNum(row.weight, 2)}
                            </span>
                          </span>
                          <span className="font-semibold text-ink">
                            {formatNum(row.contribution, 1)}
                          </span>
                        </div>
                      ))}

                      <div className="flex items-center justify-between gap-2 rounded-lg border border-positive-border bg-positive-soft px-3 py-2.5">
                        <span className="font-sans text-xs font-semibold text-positive sm:text-sm">
                          {t.landing.scoring.exampleResultLabel}
                        </span>
                        <span className="text-sm font-bold text-positive">
                          77 / 100 → Strong Buy
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Automatic Redistribution Note */}
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:bg-amber-500/12 dark:text-amber-200">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        {t.landing.scoring.redistributionTitle}
                      </p>
                      <p className="mt-0.5 opacity-90">
                        {t.landing.scoring.redistributionBody}
                      </p>
                    </div>
                  </div>
                </SpotlightCard>
              </div>

              <div className="order-3 hidden lg:order-2 lg:block">
                <AxisStationNode
                  index={1}
                  side="left"
                  label="Score"
                  nodeRef={(el) => {
                    desktopNodeRefs.current[1] = el;
                  }}
                />
              </div>

              {/* RIGHT: Narrative + 4-Tier Decision Matrix + Footnote */}
              <div
                data-station-reveal
                className="order-1 space-y-5 lg:order-3 lg:pl-6"
              >
                <StationEyebrow text={t.landing.s2Eyebrow} />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                  {t.landing.s2Title}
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

                {/* Decision Matrix */}
                <SpotlightCard className="mt-2 rounded-2xl p-5 sm:p-6">
                  <h3 className="border-b border-line/70 pb-3 text-sm font-semibold text-ink">
                    {t.landing.scoring.matrixTitle}
                  </h3>
                  <div className="mt-4 space-y-3">
                    {SIGNAL_MATRIX.map((tier) => (
                      <div
                        key={tier.signal}
                        className="relative overflow-hidden rounded-xl bg-elevated/60 p-3.5 pl-4"
                      >
                        <span
                          aria-hidden="true"
                          className={`absolute inset-y-0 left-0 w-1 ${tier.accentBar}`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                          >
                            {tier.signal}
                          </span>
                          <span className="font-mono text-xs font-bold text-ink-secondary tabular-nums">
                            {tier.range}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                          {t.landing.scoring.matrixDescriptions[tier.descKey]}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 border-t border-line/70 pt-3 text-[11px] font-medium text-ink-muted">
                    {t.landing.scoring.footnote}
                  </p>
                </SpotlightCard>
              </div>
            </section>

            {/* ---------- STATION 03: MEHRSPRACHIGER NEWS-HUB (LEFT copy · RIGHT card) ---------- */}
            <section
              id={STATION_IDS[2]}
              aria-label={t.landing.stationAria.s3}
              className="relative grid grid-cols-1 items-center gap-6 pl-10 lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)] lg:gap-0 lg:pl-0"
            >
              <MobileAxisDot
                index={2}
                dotRef={(el) => {
                  mobileDotRefs.current[2] = el;
                }}
              />

              <div data-station-reveal className="space-y-4 lg:pr-6">
                <StationEyebrow text={t.landing.s3Eyebrow} />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                  {t.landing.s3Title}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
                  {t.landing.s3Body}
                </p>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
                  <span className={`rounded-md px-2.5 py-1 ${LANG_BADGE.de}`}>DE</span>
                  <span className={`rounded-md px-2.5 py-1 ${LANG_BADGE.en}`}>EN</span>
                  <span className={`rounded-md px-2.5 py-1 ${LANG_BADGE.ru}`}>RU</span>
                </div>
                <div className="pt-1">
                  <Link href="/news" className={PRIMARY_BTN}>
                    {t.landing.s3Cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <AxisStationNode
                index={2}
                side="right"
                label="News"
                nodeRef={(el) => {
                  desktopNodeRefs.current[2] = el;
                }}
              />

              <div data-station-reveal className="lg:pl-6">
                <SpotlightCard className="rounded-2xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
                    <h3 className="text-base font-semibold text-ink">{t.news.title}</h3>
                    <span className="font-mono text-xs font-medium text-ink-muted">
                      {hasLiveNews ? t.common.live : t.common.preview}
                    </span>
                  </div>

                  <div className="divide-y divide-line/60">
                    {effectiveNews.map((item, i) => (
                      <article
                        key={`${item.title}-${i}`}
                        className="space-y-2 py-3.5 first:pt-4 last:pb-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                                LANG_BADGE[item.language]
                              }`}
                            >
                              {item.language.toUpperCase()}
                            </span>
                            <span className="font-medium text-ink-secondary">
                              {item.publisher}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              SENTIMENT_BADGE[item.sentiment_label]
                            }`}
                          >
                            {sentimentLabelMap[item.sentiment_label]} ·{" "}
                            {Math.round(item.sentiment_score)}
                          </span>
                        </div>
                        <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-ink sm:text-[15px]">
                          {item.title}
                        </h4>
                        <div className="flex items-center justify-between text-xs text-ink-secondary">
                          {item.related_ticker ? (
                            <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                              {item.related_ticker}
                            </span>
                          ) : (
                            <span>{t.landing.s3MacroLabel}</span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </SpotlightCard>
              </div>
            </section>

            {/* ---------- STATION 04: WATCHLIST & START (LEFT card · RIGHT closing CTAs) ---------- */}
            <section
              id={STATION_IDS[3]}
              aria-label={t.landing.stationAria.s4}
              className="relative grid grid-cols-1 items-center gap-6 pl-10 lg:grid-cols-[minmax(0,1fr)_112px_minmax(0,1fr)] lg:gap-0 lg:pl-0"
            >
              <MobileAxisDot
                index={3}
                dotRef={(el) => {
                  mobileDotRefs.current[3] = el;
                }}
              />

              <div
                data-station-reveal
                className="order-2 lg:order-1 lg:pr-6"
              >
                <WatchlistCard
                  tickers={tickers}
                  syncMode={syncMode}
                  isAuthenticated={Boolean(user)}
                />
              </div>

              <div className="order-3 hidden lg:order-2 lg:block">
                <AxisStationNode
                  index={3}
                  side="left"
                  label="Start"
                  nodeRef={(el) => {
                    desktopNodeRefs.current[3] = el;
                  }}
                />
              </div>

              <div
                data-station-reveal
                className="order-1 space-y-5 lg:order-3 lg:pl-6"
              >
                <StationEyebrow text={t.landing.s4Eyebrow} />
                <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                  {t.landing.s4Title}
                </h2>
                <p className="max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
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
        </div>
      </div>
    </div>
  );
}
