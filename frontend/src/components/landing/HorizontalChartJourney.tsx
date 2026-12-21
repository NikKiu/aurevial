"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Cloud, HardDrive, Star } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { formatIndexPoints, formatPercent, formatTimestamp } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { interpolate } from "@/locales";
import {
  MobileMiniChartAccent,
  PanoramaChartBackdrop,
} from "./PanoramaChartBackdrop";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface HorizontalChartJourneyProps {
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

const PRICE_SCALE_TICKS = ["21,400", "20,850", "20,300", "19,750", "19,200"] as const;

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const PANEL_CARD =
  "rounded-2xl border border-slate-900/[0.08] bg-white/90 shadow-[0_12px_36px_-18px_rgba(15,23,42,0.14)] dark:border-white/[0.08] dark:bg-[#11161C]/90 dark:shadow-[0_16px_42px_-20px_rgba(0,0,0,0.68)]";

const PRIMARY_BTN = `inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-ink shadow-sm transition-colors hover:bg-brand-hover ${FOCUS_RING}`;

const SECONDARY_BTN = `inline-flex items-center gap-2 rounded-xl border border-slate-900/[0.12] bg-white/90 px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-elevated dark:border-white/[0.12] dark:bg-[#11161C]/90 ${FOCUS_RING}`;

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
    badgeClass: "border-positive-border bg-positive-soft text-positive",
  },
  {
    range: "60–74",
    signal: "Watch",
    meaningKey: "watch" as const,
    badgeClass: "border-brand/30 bg-brand-soft text-brand",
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
    badgeClass: "border-negative-border bg-negative-soft text-negative",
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
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand">
        {text}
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
      className="inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl border border-slate-900/[0.08] bg-white/90 px-5 py-3.5 shadow-sm dark:border-white/[0.08] dark:bg-[#11161C]/90"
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
              {formatIndexPoints(idx.price, locale)}
            </span>
            <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs font-semibold text-ink-secondary">
              {formatCurrencyCode(idx.currency)}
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

  return (
    <div className={`${PANEL_CARD} p-5 sm:p-6`}>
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
                  className="h-7 w-16"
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
    </div>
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
    <div className={`${PANEL_CARD} p-5 sm:p-6`}>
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
    </div>
  );
}

export function HorizontalChartJourney({
  indices,
  news,
  updatedAt,
}: HorizontalChartJourneyProps) {
  const { locale, t } = useTranslation();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const bgLayerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pinRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const pillBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const horizontalTriggerRef = useRef<ScrollTrigger | null>(null);
  const lastActiveRef = useRef<number>(0);

  const setActiveStationDom = useCallback((index: number) => {
    const clamped = Math.min(3, Math.max(0, index));
    if (lastActiveRef.current === clamped) return;
    lastActiveRef.current = clamped;

    pillBtnRefs.current.forEach((btn, idx) => {
      if (!btn) return;
      const active = idx === clamped;
      btn.dataset.active = active ? "true" : "false";
      if (active) {
        btn.setAttribute("aria-current", "step");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    pinRefs.current.forEach((pin, idx) => {
      if (!pin) return;
      pin.dataset.pinActive = idx === clamped ? "true" : "false";
    });
  }, []);

  const scrollToStation = useCallback((index: number) => {
    if (typeof window === "undefined") return;
    const clamped = Math.min(3, Math.max(0, index));
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const st = horizontalTriggerRef.current;

    if (st) {
      const targetY = st.start + (st.end - st.start) * (clamped / 3);
      window.scrollTo({ top: targetY, behavior: reduced ? "auto" : "smooth" });
      return;
    }

    const el = document.getElementById(STATION_IDS[clamped]);
    if (!el) return;
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 80);
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }, []);

  const effectiveIndices =
    indices && indices.length > 0 ? indices : FALLBACK_INDICES;
  const hasLiveIndices = Boolean(indices && indices.length > 0);

  // Single GSAP ScrollTrigger engine (zero Lenis, zero setState in onUpdate, GPU transform/opacity only).
  useGSAP(
    () => {
      const stageViewport = stageViewportRef.current;
      const track = trackRef.current;
      const progressBar = progressBarRef.current;
      const layers = bgLayerRefs.current;
      if (!stageViewport || !track) return undefined;

      const mm = gsap.matchMedia();

      // Desktop (>= 1024px): true pinned horizontal 400vw track synced with continuous area chart
      mm.add("(min-width: 1024px)", () => {
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        layers.forEach((layer, idx) => {
          if (layer) gsap.set(layer, { opacity: idx === 0 ? 1 : 0 });
        });

        const getScrollDistance = () =>
          Math.max(1, track.scrollWidth - stageViewport.clientWidth);

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: stageViewport,
            start: "top 64px",
            end: () => `+=${Math.round(window.innerWidth * 3)}`,
            pin: true,
            scrub: reduced ? true : 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const idx = Math.min(3, Math.max(0, Math.round(self.progress * 3)));
              setActiveStationDom(idx);
            },
          },
        });

        horizontalTriggerRef.current = tl.scrollTrigger ?? null;

        tl.to(
          track,
          {
            x: () => -getScrollDistance(),
            ease: "none",
            duration: 3,
          },
          0
        );

        if (progressBar) {
          tl.fromTo(
            progressBar,
            { scaleX: 0 },
            { scaleX: 1, ease: "none", duration: 3 },
            0
          );
        }

        // Pure GPU opacity crossfades for the 4 thematic ambient glow layers
        if (layers[0]) {
          tl.to(layers[0], { opacity: 0, ease: "none", duration: 0.65 }, 0.25);
        }
        if (layers[1]) {
          tl.to(layers[1], { opacity: 1, ease: "none", duration: 0.65 }, 0.25);
          tl.to(layers[1], { opacity: 0, ease: "none", duration: 0.65 }, 1.25);
        }
        if (layers[2]) {
          tl.to(layers[2], { opacity: 1, ease: "none", duration: 0.65 }, 1.25);
          tl.to(layers[2], { opacity: 0, ease: "none", duration: 0.65 }, 2.25);
        }
        if (layers[3]) {
          tl.to(layers[3], { opacity: 1, ease: "none", duration: 0.65 }, 2.25);
        }

        const rafId = window.requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          window.cancelAnimationFrame(rafId);
          horizontalTriggerRef.current = null;
        };
      });

      // Mobile (< 1024px): native vertical flow without pinning or horizontal overflow
      mm.add("(max-width: 1023px)", () => {
        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;
        horizontalTriggerRef.current = null;

        layers.forEach((layer, idx) => {
          if (layer) gsap.set(layer, { opacity: idx === 0 ? 1 : 0 });
        });

        if (reduced) {
          if (progressBar) progressBar.style.transform = "scaleX(1)";
          gsap.utils.toArray<HTMLElement>("[data-mobile-reveal]").forEach((el) => {
            gsap.set(el, { opacity: 1, y: 0 });
          });
          return undefined;
        }

        if (progressBar) {
          progressBar.style.transform = "scaleX(0.25)";
        }

        const crossfadeTo = (targetIdx: number) => {
          layers.forEach((layer, idx) => {
            if (!layer) return;
            gsap.to(layer, {
              opacity: idx === targetIdx ? 1 : 0,
              duration: 0.5,
              ease: "power2.out",
              overwrite: "auto",
            });
          });
          setActiveStationDom(targetIdx);
          if (progressBar) {
            progressBar.style.transform = `scaleX(${(targetIdx + 1) / 4})`;
          }
        };

        STATION_IDS.forEach((id, index) => {
          const el = document.getElementById(id);
          if (!el) return;
          ScrollTrigger.create({
            trigger: el,
            start: "top 58%",
            end: "bottom 42%",
            onEnter: () => crossfadeTo(index),
            onEnterBack: () => crossfadeTo(index),
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-mobile-reveal]").forEach((el) => {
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

        return undefined;
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  // Recalculate ScrollTrigger pin positions once fonts settle or live index data swaps in
  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document)) return undefined;
    let active = true;
    document.fonts.ready.then(() => {
      if (active) ScrollTrigger.refresh();
    });
    return () => {
      active = false;
    };
  }, [hasLiveIndices]);

  // Support direct anchor links to /#methodik
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (window.location.hash === "#methodik") {
      const timer = window.setTimeout(() => scrollToStation(1), 160);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [scrollToStation]);

  const daxQuote = effectiveIndices.find((idx) => idx.symbol === "^GDAXI");
  const daxPinLabel =
    daxQuote && daxQuote.change_percent !== null
      ? `DAX ${formatPercent(daxQuote.change_percent, true, 2, locale)}`
      : "DAX +0,70 %";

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

  const stationLabels = [
    t.landing.stationLabels.s1,
    t.landing.stationLabels.s2,
    t.landing.stationLabels.s3,
    t.landing.stationLabels.s4,
  ];
  const stationAriaLabels = [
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
    <div
      ref={rootRef}
      className="full-bleed relative overflow-x-clip bg-canvas text-ink"
    >
      {/* Sticky thematic radial-gradient layers crossfaded purely via GPU opacity */}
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
        {/* ---------- HERO ---------- */}
        <section
          id="station-0"
          aria-label={t.landing.heroAria}
          className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-5xl flex-col items-center justify-center px-4 pb-12 pt-8 text-center sm:px-6 lg:px-8"
        >
          <div className="max-w-4xl space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-slate-900/[0.08] bg-white/90 px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-brand shadow-xs dark:border-white/[0.1] dark:bg-[#11161C]/90">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
              {t.landing.eyebrow}
            </p>

            <h1 className="text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl lg:leading-[1.06] xl:text-[4.15rem]">
              <span className="hidden sm:inline">
                {t.landing.headlineLine1}
                <br />
                {t.landing.headlineLine2}
              </span>
              <span className="sm:hidden">{t.landing.headlineMobile}</span>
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
          </div>
        </section>

        {/* ---------- 4-STATION HORIZONTAL CHART JOURNEY (Desktop >=1024px) / VERTICAL FLOW (<1024px) ---------- */}
        <div className="pb-16 lg:pb-0">
          <div
            ref={stageViewportRef}
            className="relative w-full lg:h-[calc(100vh-4rem)] lg:min-h-[600px] lg:overflow-hidden"
          >
            {/* Fixed decorative right-edge price scale & bottom-left session label (desktop only) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-4 z-20 hidden flex-col justify-between py-20 font-mono text-[11px] font-medium text-ink-muted/65 tabular-nums lg:flex"
            >
              {PRICE_SCALE_TICKS.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 left-6 z-20 hidden font-mono text-[11px] font-medium tracking-[0.12em] text-ink-muted/65 lg:block"
            >
              XETRA · NYSE · NASDAQ
            </span>

            {/* Horizontal track: 400vw flex-row on desktop, native vertical stack on mobile */}
            <div
              ref={trackRef}
              aria-label={t.landing.trackAria}
              className="relative flex w-full flex-col gap-10 lg:h-full lg:w-[400vw] lg:flex-row lg:flex-nowrap lg:gap-0 lg:will-change-transform"
            >
              <PanoramaChartBackdrop
                pinRefs={pinRefs}
                daxLabel={daxPinLabel}
                newsLabel={t.landing.chartPins.news}
                watchlistLabel={t.landing.chartPins.watchlist}
              />

              {/* Station 01 (Markt): Text LEFT · Live Index Card RIGHT */}
              <section
                id={STATION_IDS[0]}
                aria-label={stationAriaLabels[0]}
                className="relative z-10 w-full shrink-0 lg:flex lg:h-full lg:w-screen lg:items-center"
              >
                <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-14">
                  <div
                    data-mobile-reveal
                    className={`${PANEL_CARD} space-y-5 p-6 sm:p-7 lg:col-span-5`}
                  >
                    <StationEyebrow text={t.landing.s1Eyebrow} />
                    <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                      {t.landing.s1Title}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                      {t.landing.s1Body}
                    </p>
                    <MobileMiniChartAccent id="s1" />
                    <div className="pt-1">
                      <Link href="/market" className={PRIMARY_BTN}>
                        {t.landing.ctaMarket}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div data-mobile-reveal className="lg:col-span-7">
                    <MarketListCard
                      indices={effectiveIndices}
                      hasLiveData={hasLiveIndices}
                      updatedAt={updatedAt}
                    />
                  </div>
                </div>
              </section>

              {/* Station 02 (Scoring): Score Breakdown LEFT · Text RIGHT */}
              <section
                id={STATION_IDS[1]}
                aria-label={stationAriaLabels[1]}
                className="relative z-10 w-full shrink-0 lg:flex lg:h-full lg:w-screen lg:items-center"
              >
                <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-14">
                  <div
                    data-mobile-reveal
                    className="order-2 lg:order-1 lg:col-span-7"
                  >
                    <div className={`${PANEL_CARD} p-5 sm:p-6`}>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
                        <h3 className="text-base font-semibold text-ink">
                          {t.landing.s2CardTitle}
                        </h3>
                        <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                          45 / 30 / 25
                        </span>
                      </div>

                      <div className="mt-4 space-y-3.5">
                        {localizedPillars.map((pillar) => (
                          <div key={pillar.key} className="space-y-1.5">
                            <div className="flex items-baseline justify-between gap-2 text-sm">
                              <span className="font-semibold text-ink">
                                {pillar.label}
                              </span>
                              <span className="font-mono font-semibold text-brand tabular-nums">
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
                            <p className="text-xs text-ink-secondary">
                              {pillar.detail}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-line/70 pt-4 sm:grid-cols-2">
                        {SIGNAL_SCALE.map((tier) => (
                          <div
                            key={tier.signal}
                            className="flex items-center justify-between gap-2 rounded-lg bg-elevated/80 px-3 py-2"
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

                      <p className="mt-3.5 text-xs leading-relaxed text-ink-secondary">
                        {t.landing.s2RedistributeNote}
                      </p>
                    </div>
                  </div>

                  <div
                    data-mobile-reveal
                    className={`${PANEL_CARD} order-1 space-y-5 p-6 sm:p-7 lg:order-2 lg:col-span-5`}
                  >
                    <StationEyebrow text={t.landing.s2Eyebrow} />
                    <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                      {t.landing.s2Title}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                      {t.landing.s2Body}
                    </p>
                    <MobileMiniChartAccent id="s2" />
                    <div className="pt-1">
                      <Link href="/recommendations" className={PRIMARY_BTN}>
                        {t.landing.s2Cta}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              {/* Station 03 (News-Hub): Text LEFT · Compact Editorial News Preview RIGHT */}
              <section
                id={STATION_IDS[2]}
                aria-label={stationAriaLabels[2]}
                className="relative z-10 w-full shrink-0 lg:flex lg:h-full lg:w-screen lg:items-center"
              >
                <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-14">
                  <div
                    data-mobile-reveal
                    className={`${PANEL_CARD} space-y-5 p-6 sm:p-7 lg:col-span-5`}
                  >
                    <StationEyebrow text={t.landing.s3Eyebrow} />
                    <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                      {t.landing.s3Title}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                      {t.landing.s3Body}
                    </p>
                    <MobileMiniChartAccent id="s3" />
                    <div className="pt-1">
                      <Link href="/news" className={PRIMARY_BTN}>
                        {t.landing.s3Cta}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div data-mobile-reveal className="lg:col-span-7">
                    <div className={`${PANEL_CARD} p-5 sm:p-6`}>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-3">
                        <h3 className="text-base font-semibold text-ink">
                          {t.news.title}
                        </h3>
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                          <span className={`rounded px-1.5 py-0.5 ${LANG_BADGE.de}`}>DE</span>
                          <span className={`rounded px-1.5 py-0.5 ${LANG_BADGE.en}`}>EN</span>
                          <span className={`rounded px-1.5 py-0.5 ${LANG_BADGE.ru}`}>RU</span>
                        </div>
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
                              <span>
                                {hasLiveNews ? t.common.live : t.common.preview}
                              </span>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Station 04 (Start / Watchlist): Watchlist Card LEFT · Closing Text & CTAs RIGHT */}
              <section
                id={STATION_IDS[3]}
                aria-label={stationAriaLabels[3]}
                className="relative z-10 w-full shrink-0 lg:flex lg:h-full lg:w-screen lg:items-center"
              >
                <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-14">
                  <div
                    data-mobile-reveal
                    className="order-2 lg:order-1 lg:col-span-6"
                  >
                    <WatchlistCard
                      tickers={tickers}
                      syncMode={syncMode}
                      isAuthenticated={Boolean(user)}
                    />
                  </div>

                  <div
                    data-mobile-reveal
                    className={`${PANEL_CARD} order-1 space-y-5 p-6 sm:p-8 lg:order-2 lg:col-span-6`}
                  >
                    <StationEyebrow text={t.landing.s4Eyebrow} />
                    <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-3xl lg:text-4xl lg:leading-[1.12]">
                      {t.landing.s4Title}
                    </h2>
                    <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                      {t.landing.s4Body}
                    </p>
                    <MobileMiniChartAccent id="s4" />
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
                        className={`rounded-lg px-3 py-2 text-sm font-semibold text-brand transition-colors hover:underline ${FOCUS_RING}`}
                      >
                        {user ? t.landing.s4ToWatchlist : t.landing.s4ToLogin}
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Compact bottom-center clickable 4-station progress pill */}
            <nav
              aria-label={t.landing.navAria}
              className="landing-progress-pill rounded-2xl border border-slate-900/[0.08] bg-white/95 px-2.5 py-2 shadow-md dark:border-white/[0.1] dark:bg-[#11161C]/95 sm:px-3.5"
            >
              <div
                aria-hidden="true"
                className="mb-1.5 h-[2px] w-full overflow-hidden rounded-full bg-elevated"
              >
                <div
                  ref={progressBarRef}
                  style={{ transform: "scaleX(0)" }}
                  className="h-full origin-left rounded-full bg-brand"
                />
              </div>
              <div className="flex items-center gap-1 sm:gap-1.5">
                {STATION_IDS.map((id, index) => {
                  const isInitialActive = index === 0;
                  const num = String(index + 1).padStart(2, "0");
                  return (
                    <button
                      key={id}
                      ref={(el) => {
                        pillBtnRefs.current[index] = el;
                      }}
                      type="button"
                      data-active={isInitialActive ? "true" : "false"}
                      aria-current={isInitialActive ? "step" : undefined}
                      aria-label={stationAriaLabels[index]}
                      onClick={() => scrollToStation(index)}
                      className={`min-h-[36px] rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold whitespace-nowrap text-ink-secondary transition-colors hover:bg-elevated hover:text-ink data-[active=true]:bg-brand-soft data-[active=true]:text-brand sm:px-3 ${FOCUS_RING}`}
                    >
                      <span className="hidden sm:inline">
                        {stationLabels[index]}
                      </span>
                      <span className="sm:hidden">{num}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
