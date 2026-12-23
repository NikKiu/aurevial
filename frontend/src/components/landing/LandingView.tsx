"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useTheme } from "next-themes";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Cloud,
  HardDrive,
  Headphones,
  Layers,
  Newspaper,
  Sunrise,
} from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { MarketStatusBadge } from "@/components/ui/MarketStatusBadge";
import { Sparkline } from "@/components/ui/Sparkline";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import {
  FULL_NEWS_HUB_QUERY,
  fetchMarketReport,
  fetchNewsHub,
  getCachedMarketReport,
  getCachedNewsHub,
} from "@/lib/api";
import { formatIndexPoints, formatPercent } from "@/lib/format";
import type {
  IndexQuote,
  NewsArticleItem,
  NewsLanguage,
  SentimentLabel,
} from "@/lib/types";
import type { InvalidateRef } from "./DepthChartCanvas";
import { HudGlassCard } from "./HudGlassCard";
import { ScoringSimulatorOverlay } from "./ScoringSimulatorOverlay";
import { StationNavigation } from "./StationNavigation";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const DepthChartCanvas = dynamic(
  () => import("./DepthChartCanvas").then((mod) => mod.DepthChartCanvas),
  { ssr: false },
);

const STATION_TARGET_PROGRESS = [0, 0.28, 0.5, 0.7, 1.0] as const;

// Deterministic illustrative 5-index preview used only while live backend quotes are unavailable.
const ILLUSTRATIVE_INDICES: readonly IndexQuote[] = [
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
    name: "NASDAQ",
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
    change: 118.2,
    change_percent: 0.27,
    currency: "USD",
    sparkline: [43580, 43640, 43610, 43695, 43730, 43765, 43812],
  },
  {
    symbol: "^STOXX50E",
    name: "EURO STOXX 50",
    region: "EU",
    price: 5112.8,
    change: 19.6,
    change_percent: 0.38,
    currency: "EUR",
    sparkline: [5045, 5062, 5058, 5074, 5088, 5096, 5113],
  },
];

const emptySubscribe = () => () => {};

function subscribeMobile(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(max-width: 1023px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getMobileSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 1023px)").matches;
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface CoordinatedNewsCard {
  key: string;
  language: NewsLanguage;
  badge: "DE" | "EN" | "RU";
  title: string;
  source: string;
  sentiment: SentimentLabel;
  topicLabel: string;
  isSample: boolean;
  anchorLabel: string;
}

const SENTIMENT_STYLE: Record<SentimentLabel, string> = {
  positive: "border-positive/35 bg-positive-soft text-positive",
  neutral: "border-gold/30 bg-gold-soft text-gold-text",
  negative: "border-negative/35 bg-negative-soft text-negative",
};

const ANCHOR_DOT_CLASS: Record<SentimentLabel, string> = {
  positive: "bg-positive",
  neutral: "bg-gold",
  negative: "bg-negative",
};

function StationEyebrow({
  station,
  children,
}: {
  station: number;
  children: ReactNode;
}) {
  return (
    <p className="inline-flex items-center gap-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-text">
      <span
        data-station-rule={station}
        aria-hidden="true"
        className="h-px w-6 shrink-0 origin-left bg-gold"
      />
      <span>{children}</span>
    </p>
  );
}

export function LandingView() {
  const { locale, t } = useTranslation();
  const { user } = useAuth();
  const { tickers, syncMode } = useWatchlist();
  const { resolvedTheme } = useTheme();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  // Refs shared directly with the 3D Canvas and GSAP master ScrollTrigger (zero per-frame React state).
  const rootRef = useRef<HTMLDivElement | null>(null);
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const stationRefs = useRef<(HTMLElement | null)[]>([]);
  const scrollProgressRef = useRef(0);
  const invalidateRef: InvalidateRef = useRef<(() => void) | null>(null);
  const activeStationRef = useRef(0);
  const masterTriggerRef = useRef<ScrollTrigger | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);

  const [activeStation, setActiveStation] = useState(0);
  const [liveIndices, setLiveIndices] = useState<IndexQuote[] | null>(null);
  const [liveNews, setLiveNews] = useState<NewsArticleItem[] | null>(null);

  const isDark = mounted ? resolvedTheme !== "light" : true;
  const isLiveIndices = Boolean(
    liveIndices && liveIndices.some((i) => i.price !== null),
  );

  // Hydrate optional live market & news data strictly client-side in useEffect (no SSR/cache mismatch).
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const cachedMarket = getCachedMarketReport();
    const cachedHub = getCachedNewsHub(FULL_NEWS_HUB_QUERY);
    if (cachedMarket || cachedHub) {
      Promise.resolve().then(() => {
        if (!active) return;
        if (cachedMarket?.indices.some((idx) => idx.price !== null)) {
          setLiveIndices(cachedMarket.indices);
        }
        if (cachedHub?.items.length) {
          setLiveNews(cachedHub.items);
        }
      });
    }

    fetchMarketReport(controller.signal)
      .then((res) => {
        if (!active) return;
        if (res.indices.some((idx) => idx.price !== null)) {
          setLiveIndices(res.indices);
        }
      })
      .catch(() => {
        // Keep explicitly labeled illustrative preview when backend is offline or cold-starting.
      });

    fetchNewsHub({ category: "all", limit: 30 }, controller.signal)
      .then((res) => {
        if (!active) return;
        if (res.items.length > 0) {
          setLiveNews(res.items);
        }
      })
      .catch(() => {
        // Keep explicitly labeled sample items when backend is offline or cold-starting.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  // Measure stable viewport height unit for mobile browser chrome resilience.
  useEffect(() => {
    let lastWidth = window.innerWidth;
    let resizeTimer: number | null = null;

    const applyVh = () => {
      document.documentElement.style.setProperty(
        "--landing-vh",
        `${window.innerHeight * 0.01}px`,
      );
      invalidateRef.current?.();
    };
    applyVh();

    const onResize = () => {
      const nextWidth = window.innerWidth;
      if (Math.abs(nextWidth - lastWidth) > 1 || window.innerWidth >= 1024) {
        lastWidth = nextWidth;
        applyVh();
      }
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        ScrollTrigger.refresh();
        invalidateRef.current?.();
      }, 150);
    };

    const onOrientationChange = () => {
      window.setTimeout(() => {
        lastWidth = window.innerWidth;
        applyVh();
        ScrollTrigger.refresh();
      }, 200);
    };

    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("orientationchange", onOrientationChange, {
      passive: true,
    });
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientationChange);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    };
  }, []);

  // Single master GSAP timeline & single ScrollTrigger across the exact 500vh scroll runway.
  useGSAP(
    () => {
      if (reducedMotion) {
        scrollProgressRef.current = 0;
        invalidateRef.current?.();
        masterTriggerRef.current = null;
        return;
      }

      const runway = runwayRef.current;
      const stations = stationRefs.current;
      if (!runway || stations.length < 5 || stations.some((el) => !el)) {
        return;
      }

      gsap.set(stations[0], { autoAlpha: 1, scale: 1, y: 0 });
      for (let i = 1; i < 5; i++) {
        gsap.set(stations[i], { autoAlpha: 0, scale: 0.92, y: 20 });
      }

      const timeline = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: {
          trigger: runway,
          start: "top top",
          end: "bottom top",
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            scrollProgressRef.current = self.progress;
            invalidateRef.current?.();

            if (progressFillRef.current) {
              progressFillRef.current.style.transform = `scaleY(${self.progress})`;
            }

            const next = Math.min(4, Math.floor(self.progress * 5));
            if (next !== activeStationRef.current) {
              activeStationRef.current = next;
              setActiveStation(next);
            }
          },
        },
      });

      masterTriggerRef.current = timeline.scrollTrigger ?? null;

      // Normalized 0.00 -> 1.00 choreography locked to the 5 chapters.
      // Strict 0.02 zero-opacity gaps centered at 0.20, 0.40, 0.60, and 0.80 prevent any text overlap.
      timeline
        // Station 0 out (0.145 -> 0.190), clean gap 0.190 -> 0.210
        .to(
          stations[0],
          {
            autoAlpha: 0,
            scale: 1.03,
            y: -16,
            duration: 0.045,
            ease: "power2.in",
          },
          0.145,
        )
        // Station 1 in (0.210 -> 0.255) & out (0.345 -> 0.390), clean gap 0.390 -> 0.410
        .to(
          stations[1],
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.045, ease: "power2.out" },
          0.21,
        )
        .to(
          stations[1],
          {
            autoAlpha: 0,
            scale: 1.03,
            y: -16,
            duration: 0.045,
            ease: "power2.in",
          },
          0.345,
        )
        // Station 2 in (0.410 -> 0.455) & out (0.545 -> 0.590), clean gap 0.590 -> 0.610 (zero overlap with Station 3)
        .to(
          stations[2],
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.045, ease: "power2.out" },
          0.41,
        )
        .to(
          stations[2],
          {
            autoAlpha: 0,
            scale: 1.03,
            y: -16,
            duration: 0.045,
            ease: "power2.in",
          },
          0.545,
        )
        // Station 3 in (0.610 -> 0.655) & out (0.745 -> 0.790), clean gap 0.790 -> 0.810
        .to(
          stations[3],
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.045, ease: "power2.out" },
          0.61,
        )
        .to(
          stations[3],
          {
            autoAlpha: 0,
            scale: 1.03,
            y: -16,
            duration: 0.045,
            ease: "power2.in",
          },
          0.745,
        )
        // Station 4 in (0.810 -> 0.860) and hold through final camera reveal
        .to(
          stations[4],
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.05, ease: "power2.out" },
          0.81,
        )
        .set({}, {}, 1.0);

      // Gold hairline anchors draw in just after each chapter fades in (transform-only, no layout shift).
      const ruleStarts: [number, number][] = [
        [1, 0.225],
        [2, 0.425],
        [3, 0.625],
        [4, 0.825],
      ];
      for (const [station, start] of ruleStarts) {
        const rule = rootRef.current?.querySelector<HTMLElement>(
          `[data-station-rule="${station}"]`,
        );
        if (rule) {
          timeline.fromTo(
            rule,
            { scaleX: 0 },
            { scaleX: 1, duration: 0.04, ease: "power2.out" },
            start,
          );
        }
      }

      // Sync immediately in case the browser restored a non-zero scroll offset on reload.
      if (timeline.scrollTrigger) {
        const p = timeline.scrollTrigger.progress;
        scrollProgressRef.current = p;
        const idx = Math.min(4, Math.floor(p * 5));
        activeStationRef.current = idx;
        if (progressFillRef.current) {
          progressFillRef.current.style.transform = `scaleY(${p})`;
        }
        invalidateRef.current?.();
      }

      return () => {
        masterTriggerRef.current = null;
        timeline.scrollTrigger?.kill();
        timeline.kill();
      };
    },
    { scope: rootRef, dependencies: [reducedMotion], revertOnUpdate: true },
  );

  // Calm one-time reveal of secondary hero elements once the client (and WebGL corridor) has mounted.
  useGSAP(
    () => {
      if (!mounted) return;
      const targets =
        rootRef.current?.querySelectorAll<HTMLElement>("[data-hero-reveal]");
      if (!targets || targets.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          targets,
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.8,
            delay: 0.1,
            stagger: 0.12,
            ease: "power2.out",
            clearProps: "opacity,visibility,transform",
          },
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [mounted] },
  );

  const handleSelectStation = (index: number) => {
    const clamped = Math.max(0, Math.min(4, index));
    if (reducedMotion) {
      const targetEl = stationRefs.current[clamped];
      activeStationRef.current = clamped;
      setActiveStation(clamped);
      targetEl?.scrollIntoView({ behavior: "auto", block: "start" });
      return;
    }

    const trigger = masterTriggerRef.current;
    const progress = STATION_TARGET_PROGRESS[clamped];
    if (trigger) {
      const targetY = trigger.start + (trigger.end - trigger.start) * progress;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    } else {
      const fallbackTop = window.innerHeight * 5 * progress;
      window.scrollTo({ top: fallbackTop, behavior: "smooth" });
    }
  };

  // Merge real indices with deterministic illustrative 5-index set.
  const displayIndices = useMemo<IndexQuote[]>(() => {
    if (!isLiveIndices || !liveIndices) {
      return [...ILLUSTRATIVE_INDICES];
    }
    const bySymbol = new Map(liveIndices.map((idx) => [idx.symbol, idx]));
    return ILLUSTRATIVE_INDICES.map((fallback) => {
      const live = bySymbol.get(fallback.symbol);
      return live && live.price !== null ? live : fallback;
    });
  }, [isLiveIndices, liveIndices]);

  // Coordinate exactly 3 multilingual news cards (DE, EN, RU) linked to the 3 curve markers.
  const newsCards = useMemo<CoordinatedNewsCard[]>(() => {
    const fallbackSpecs: {
      lang: NewsLanguage;
      badge: "DE" | "EN" | "RU";
      title: string;
      source: string;
      sentiment: SentimentLabel;
      topic: string;
      anchor: string;
    }[] = [
      {
        lang: "de",
        badge: "DE",
        title: t.landing.s3FallbackNews.n1Title,
        source: t.landing.s3SampleSources.n1,
        sentiment: "positive",
        topic: "Tech & KI",
        anchor: "Z-51",
      },
      {
        lang: "en",
        badge: "EN",
        title: t.landing.s3FallbackNews.n2Title,
        source: t.landing.s3SampleSources.n2,
        sentiment: "neutral",
        topic: "Macro",
        anchor: "Z-57",
      },
      {
        lang: "ru",
        badge: "RU",
        title: t.landing.s3FallbackNews.n3Title,
        source: t.landing.s3SampleSources.n3,
        sentiment: "negative",
        topic: "Industrials",
        anchor: "Z-63",
      },
    ];

    return fallbackSpecs.map((spec) => {
      const matched = liveNews?.find((item) => item.language === spec.lang);
      if (matched) {
        return {
          key: `${spec.lang}-${matched.id}`,
          language: spec.lang,
          badge: spec.badge,
          title: matched.title,
          source: matched.source,
          sentiment: matched.sentiment_label,
          topicLabel: matched.category_label,
          isSample: false,
          anchorLabel: spec.anchor,
        };
      }
      return {
        key: `${spec.lang}-sample`,
        language: spec.lang,
        badge: spec.badge,
        title: spec.title,
        source: spec.source,
        sentiment: spec.sentiment,
        topicLabel: spec.topic,
        isSample: true,
        anchorLabel: spec.anchor,
      };
    });
  }, [liveNews, t.landing.s3FallbackNews, t.landing.s3SampleSources]);

  const sentimentLabel = (s: SentimentLabel) =>
    s === "positive"
      ? t.sentiment.positive
      : s === "negative"
        ? t.sentiment.negative
        : t.sentiment.neutral;

  const primaryCtaClass =
    "group inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-xs font-semibold text-brand-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_10px_24px_-10px_rgba(17,34,77,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_14px_28px_-10px_rgba(17,34,77,0.52)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_10px_24px_-10px_rgba(212,175,55,0.36)] dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_14px_28px_-10px_rgba(229,199,107,0.46)] sm:min-h-11 sm:px-4 sm:text-[13px]";
  const secondaryCtaClass =
    "group landing-hud-chip inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:min-h-11 sm:px-4 sm:text-[13px]";

  const watchlistPreview =
    tickers.length > 0 ? tickers.slice(0, 4) : ["NVDA", "SAP.DE", "AFX.DE"];

  const stationShellClass = (index: number) =>
    reducedMotion
      ? "relative mx-auto flex min-h-[82svh] w-full max-w-[1440px] flex-col justify-center px-4 pb-10 pt-24 sm:px-6"
      : `landing-station absolute inset-0 mx-auto flex w-full max-w-[1440px] flex-col px-4 pb-24 pt-20 sm:px-6 sm:pb-12 sm:pt-22 ${
          activeStation === index
            ? "pointer-events-auto"
            : "pointer-events-none"
        } ${index > 0 ? "invisible opacity-0" : ""}`;

  const valueProps = [
    {
      href: "/recommendations",
      Icon: Activity,
      title: t.landing.valueProps.signalsTitle,
      meta: t.landing.valueProps.signalsMeta,
    },
    {
      href: "/news",
      Icon: Newspaper,
      title: t.landing.valueProps.newsTitle,
      meta: t.landing.valueProps.newsMeta,
    },
    {
      href: "/news?tab=briefing",
      Icon: Headphones,
      title: t.landing.valueProps.briefingTitle,
      meta: t.landing.valueProps.briefingMeta,
    },
  ];

  return (
    <div ref={rootRef} className="relative w-full text-ink">
      {/* Persistent Fixed WebGL Financial Corridor Canvas (not SSR-rendered, never inside transformed ancestor) */}
      {mounted && (
        <DepthChartCanvas
          scrollProgressRef={scrollProgressRef}
          invalidateRef={invalidateRef}
          isDark={isDark}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
          fallbackNotice={t.landing.webglFallbackNotice}
        />
      )}

      {/* Warm Champagne Porcelain / Midnight Sovereign atmospheric glow overlay */}
      <div
        aria-hidden="true"
        className="landing-atmosphere-overlay pointer-events-none fixed inset-0 z-[1]"
      />

      {/* Five-chapter foreground stage */}
      <div
        className={
          reducedMotion
            ? "relative z-10 w-full"
            : "pointer-events-none fixed inset-0 z-10 overflow-hidden"
        }
      >
        {/* STATION 00 — Arrival / Hero (0–20%) */}
        <section
          id="station-0"
          ref={(el) => {
            stationRefs.current[0] = el;
          }}
          aria-label={t.landing.heroAria}
          className={`${stationShellClass(0)} justify-between lg:justify-center`}
        >
          {/* Soft radial vignette protecting Hero typography inside the desktop left safe-zone */}
          <div
            aria-hidden="true"
            className="landing-hero-vignette pointer-events-none absolute inset-0 -z-10 hidden lg:block"
          />

          <div className="mt-4 max-w-xl sm:mt-8 lg:mt-0 lg:max-w-[40rem]">
            <p className="landing-hud-chip mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-text sm:mb-5">
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">{t.landing.eyebrow}</span>
              <span className="sm:hidden">{t.landing.eyebrowMobile}</span>
            </p>
            <h1 className="text-balance text-[2rem] font-semibold leading-[1.06] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[2.6rem] xl:text-[2.8rem]">
              <span className="hidden sm:inline">
                {t.landing.headlineLine1}
                <br />
                {t.landing.headlineLine2}
              </span>
              <span className="sm:hidden">{t.landing.headlineMobile}</span>
            </h1>
            <p className="mt-4 max-w-md text-pretty text-sm leading-relaxed text-ink-secondary sm:mt-5 sm:text-base">
              <span className="hidden sm:inline">{t.landing.subline}</span>
              <span className="sm:hidden">{t.landing.sublineMobile}</span>
            </p>

            <div className="mt-6 grid grid-cols-2 gap-2 sm:mt-7 sm:flex sm:flex-wrap sm:gap-3">
              <Link href="/market" className={`${primaryCtaClass} min-w-0`}>
                <span className="truncate">{t.landing.ctaMarket}</span>
                <ArrowRight
                  className="hidden h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 sm:block"
                  aria-hidden="true"
                />
              </Link>
              <Link
                href="/news?tab=briefing"
                className={`${secondaryCtaClass} min-w-0`}
              >
                <Headphones
                  className="h-3.5 w-3.5 shrink-0 text-gold-text"
                  aria-hidden="true"
                />
                <span className="truncate">{t.landing.ctaBriefing}</span>
              </Link>
            </div>

            {/* Terminal-style value strip: three product pillars + live benchmark footer */}
            <HudGlassCard
              interactive={false}
              data-hero-reveal=""
              className={`mt-6 w-full max-w-[34rem] rounded-2xl sm:mt-8 ${mounted ? "" : "opacity-0"}`}
            >
              <nav
                aria-label={t.landing.valueStripAria}
                className="grid grid-cols-3 divide-x divide-line"
              >
                {valueProps.map(({ href, Icon, title, meta }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group flex min-w-0 flex-col gap-1.5 px-3 py-3 transition-colors duration-200 hover:bg-gold-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:px-4 sm:py-3.5"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <Icon
                        className="h-3.5 w-3.5 shrink-0 text-gold-text"
                        aria-hidden="true"
                      />
                      <ArrowUpRight
                        className="h-3 w-3 shrink-0 text-ink-muted transition-[color,transform] duration-200 group-hover:-translate-y-px group-hover:translate-x-px group-hover:text-ink"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-xs font-semibold leading-tight text-ink sm:text-[13px]">
                      {title}
                    </span>
                    <span className="truncate font-mono text-[10px] text-ink-muted tabular-nums">
                      {meta}
                    </span>
                  </Link>
                ))}
              </nav>

              <div
                role="group"
                aria-label={t.landing.indexPillAria}
                className="hidden flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line px-4 py-2.5 sm:flex"
              >
                {isLiveIndices && (
                  <span
                    className="relative flex h-2 w-2 shrink-0 items-center justify-center"
                    aria-hidden="true"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-55 motion-reduce:hidden" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-positive" />
                  </span>
                )}
                {displayIndices.slice(0, 3).map((idx, i) => (
                  <div key={idx.symbol} className="flex items-center gap-3">
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className="h-3 w-px bg-line-strong"
                      />
                    )}
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] font-medium text-ink-secondary">
                        {idx.name}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                        {formatIndexPoints(idx.price, locale)}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold tabular-nums ${
                          (idx.change_percent ?? 0) >= 0
                            ? "text-positive"
                            : "text-negative"
                        }`}
                      >
                        {formatPercent(idx.change_percent, true, 2, locale)}
                      </span>
                    </div>
                  </div>
                ))}
                {!isLiveIndices && (
                  <span className="ml-auto rounded border border-gold/25 bg-gold-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-gold-text">
                    {t.landing.simulatedBadge}
                  </span>
                )}
              </div>
            </HudGlassCard>
          </div>

          {!reducedMotion && (
            <div
              data-hero-reveal=""
              className={`landing-hud-chip pointer-events-none absolute bottom-8 left-6 hidden w-fit items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink lg:inline-flex ${
                mounted ? "" : "opacity-0"
              }`}
            >
              <ArrowDown
                className="h-3.5 w-3.5 shrink-0 text-gold-text"
                aria-hidden="true"
              />
              <span>{t.landing.scrollCue}</span>
            </div>
          )}
        </section>

        {/* STATION 01 — Live Market (20–40%) */}
        <section
          id="station-1"
          ref={(el) => {
            stationRefs.current[1] = el;
          }}
          aria-label={t.landing.s1Eyebrow}
          className={`${stationShellClass(1)} justify-between`}
        >
          <div className="mt-2 max-w-lg lg:mt-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <StationEyebrow station={1}>{t.landing.s1Eyebrow}</StationEyebrow>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${
                  isLiveIndices
                    ? "border-positive/35 bg-positive-soft text-positive"
                    : "border-gold/30 bg-gold-soft text-gold-text"
                }`}
              >
                {isLiveIndices && (
                  <span
                    className="relative flex h-1.5 w-1.5 items-center justify-center"
                    aria-hidden="true"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-60 motion-reduce:hidden" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-positive" />
                  </span>
                )}
                <span>
                  {isLiveIndices ? t.common.live : t.landing.simulatedBadge}
                </span>
              </span>
            </div>
            <h2 className="mt-3 text-balance text-2xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
              {t.landing.s1Title}
            </h2>
            <p className="mt-2 text-pretty text-xs leading-relaxed text-ink-secondary sm:text-sm">
              <span className="hidden sm:inline">{t.landing.s1Body}</span>
              <span className="sm:hidden">{t.landing.s1BodyMobile}</span>
            </p>
          </div>

          {/* One terminal panel: hairline-divided rows on mobile, five aligned columns on desktop */}
          <HudGlassCard
            interactive={false}
            className="grid grid-cols-1 divide-y divide-line rounded-2xl lg:mb-2 lg:mr-12 lg:grid-cols-5 lg:divide-x lg:divide-y-0"
          >
            {displayIndices.map((idx) => {
              const isPos = (idx.change_percent ?? 0) >= 0;
              return (
                <div
                  key={idx.symbol}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-2 transition-colors duration-200 hover:bg-gold-soft lg:flex-col lg:items-stretch lg:gap-2.5 lg:px-4 lg:py-3.5"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {idx.name}
                      </p>
                      <p className="font-mono text-[10px] text-ink-muted">
                        {idx.region} · {idx.currency}
                      </p>
                    </div>
                    <Sparkline
                      values={idx.sparkline}
                      positive={isPos}
                      filled={false}
                      className="hidden h-6 w-14 shrink-0 sm:block"
                    />
                  </div>

                  <div
                    className="hairline-divider hidden lg:block"
                    aria-hidden="true"
                  />

                  <div className="flex shrink-0 items-center gap-2 lg:justify-between">
                    <div className="text-right lg:text-left">
                      <p className="font-mono text-xs font-semibold text-ink tabular-nums sm:text-sm">
                        {formatIndexPoints(idx.price, locale)}
                      </p>
                      <p
                        className={`font-mono text-[10px] font-semibold tabular-nums ${
                          isPos ? "text-positive" : "text-negative"
                        }`}
                      >
                        {formatPercent(idx.change_percent, true, 2, locale)}
                      </p>
                    </div>
                    {isLiveIndices ? (
                      <MarketStatusBadge
                        symbol={idx.symbol}
                        region={idx.region}
                        serverStatus={idx.market_status}
                        compact
                      />
                    ) : (
                      <span className="rounded-full border border-line/70 bg-elevated/60 px-1.5 py-0.5 font-mono text-[9px] font-medium text-ink-muted">
                        {t.landing.sampleBadge}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </HudGlassCard>
        </section>

        {/* STATION 02 — Scoring Intelligence (40–60%) */}
        <section
          id="station-2"
          ref={(el) => {
            stationRefs.current[2] = el;
          }}
          aria-label={t.landing.s2Eyebrow}
          className={`${stationShellClass(2)} justify-center`}
        >
          <div className="w-full max-w-[31rem] space-y-2.5 sm:space-y-3.5">
            <div className="max-w-lg">
              <StationEyebrow station={2}>{t.landing.s2Eyebrow}</StationEyebrow>
              <h2 className="mt-2 text-balance text-2xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:mt-3 sm:text-3xl lg:text-[2.1rem]">
                {t.landing.s2Title}
              </h2>
              <p className="mt-2 hidden text-pretty text-xs leading-relaxed text-ink-secondary sm:block sm:text-sm">
                {t.landing.s2Body}
              </p>
            </div>

            <ScoringSimulatorOverlay />
          </div>
        </section>

        {/* STATION 03 — Multilingual News & Sentiment (60–80%) */}
        <section
          id="station-3"
          ref={(el) => {
            stationRefs.current[3] = el;
          }}
          aria-label={t.landing.s3Eyebrow}
          className={`${stationShellClass(3)} justify-center`}
        >
          <div className="w-full max-w-[29rem] space-y-3">
            <div>
              <StationEyebrow station={3}>{t.landing.s3Eyebrow}</StationEyebrow>
              <h2 className="mt-2 text-balance text-2xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:mt-3 sm:text-4xl">
                {t.landing.s3Title}
              </h2>
              <p className="mt-2 hidden text-pretty text-xs leading-relaxed text-ink-secondary sm:block sm:text-sm">
                {t.landing.s3Body}
              </p>
            </div>

            {/* Single editorial feed panel with hairline-separated rows */}
            <HudGlassCard interactive={false} className="rounded-2xl">
              <ul className="divide-y divide-line">
                {newsCards.map((card) => (
                  <li key={card.key}>
                    <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-3.5 py-3 transition-colors duration-200 hover:bg-gold-soft sm:px-4 sm:py-3.5">
                      <span className="mt-0.5 inline-flex h-6 w-8 items-center justify-center rounded-md border border-brand/25 bg-brand-soft font-mono text-[10px] font-bold text-brand">
                        {card.badge}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] text-ink-muted tabular-nums">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${ANCHOR_DOT_CLASS[card.sentiment]}`}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {t.landing.s3CurveLinkLabel}: {card.anchorLabel}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SENTIMENT_STYLE[card.sentiment]}`}
                          >
                            {sentimentLabel(card.sentiment)}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-ink sm:text-[13px]">
                          {card.title}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-ink-muted">
                          <span className="truncate font-mono">
                            {card.isSample
                              ? card.source
                              : `${card.source} · ${card.topicLabel}`}
                          </span>
                          {card.isSample && (
                            <span className="shrink-0 rounded border border-gold/25 bg-gold-soft px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-gold-text">
                              {t.landing.sampleBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </HudGlassCard>

            <div className="pt-1">
              <Link href="/news" className={secondaryCtaClass}>
                <span>{t.landing.s3Cta}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* STATION 04 — Watchlist & Convergence (80–100%) */}
        <section
          id="station-4"
          ref={(el) => {
            stationRefs.current[4] = el;
          }}
          aria-label={t.landing.s4Eyebrow}
          className={`${stationShellClass(4)} justify-end pb-28 lg:justify-center lg:pb-14`}
        >
          <HudGlassCard className="w-full max-w-[33rem] rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StationEyebrow station={4}>{t.landing.s4Eyebrow}</StationEyebrow>
              <span className="rounded-full border border-line/70 bg-elevated/60 px-2.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                {t.landing.s4ConvergenceSummary}
              </span>
            </div>

            <h2 className="mt-3 text-balance text-2xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-4xl">
              {t.landing.s4Title}
            </h2>
            <p className="mt-2 max-w-xl text-pretty text-xs leading-relaxed text-ink-secondary sm:text-sm">
              {t.landing.s4Body}
            </p>

            {/* 3D Curve Comparison Legend */}
            <div className="hairline-divider mt-3.5" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span
                  className="h-2 w-4 rounded-full"
                  style={{ backgroundColor: isDark ? "#E5C76B" : "#11224D" }}
                  aria-hidden="true"
                />
                {t.landing.s4BenchmarkLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span
                  className="h-2 w-4 rounded-full"
                  style={{ backgroundColor: isDark ? "#EED68A" : "#B8923A" }}
                  aria-hidden="true"
                />
                NVDA
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span
                  className="h-2 w-4 rounded-full"
                  style={{ backgroundColor: isDark ? "#7DD3FC" : "#52637A" }}
                  aria-hidden="true"
                />
                SAP.DE
              </span>
            </div>
            <div className="hairline-divider" aria-hidden="true" />

            {/* Compact Watchlist Preview */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
                  {syncMode === "supabase" ? (
                    <Cloud className="h-3.5 w-3.5 text-positive" />
                  ) : (
                    <HardDrive className="h-3.5 w-3.5 text-gold-text" />
                  )}
                  {user
                    ? t.landing.watchlistUserTitle
                    : t.landing.watchlistPreviewTitle}
                  :
                </span>
                {watchlistPreview.map((symbol) => (
                  <span
                    key={symbol}
                    className="rounded-lg border border-line/80 bg-elevated/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-ink tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 hover:border-[#A67C1E]/40 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-[#E5C76B]/45"
                  >
                    {symbol}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-ink-muted">
                {syncMode === "supabase" && (
                  <span
                    className="relative flex h-1.5 w-1.5 items-center justify-center"
                    aria-hidden="true"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-55 motion-reduce:hidden" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-positive" />
                  </span>
                )}
                {syncMode === "supabase"
                  ? t.landing.watchlistSyncCloud
                  : t.landing.watchlistSyncLocal}
              </span>
            </div>

            {/* Three Final CTAs */}
            <div className="mt-4 flex flex-wrap gap-2">
              {user ? (
                <Link href="/watchlist" className={primaryCtaClass}>
                  <span>{t.landing.s4ToWatchlist.replace(" →", "")}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <>
                  <Link href="/login?mode=signup" className={primaryCtaClass}>
                    <span>{t.landing.s4CreateAccount}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  <Link href="/login" className={secondaryCtaClass}>
                    <span>{t.landing.s4SignIn}</span>
                  </Link>
                </>
              )}
              <Link href="/market" className={secondaryCtaClass}>
                <span>{t.landing.s4CtaMarket}</span>
              </Link>
              <Link href="/news?tab=briefing" className={secondaryCtaClass}>
                <Sunrise
                  className="h-3.5 w-3.5 text-gold-text"
                  aria-hidden="true"
                />
                <span>{t.landing.s4CtaBriefing}</span>
              </Link>
            </div>
          </HudGlassCard>
        </section>
      </div>

      {/* Five-point station progress navigation */}
      <StationNavigation
        activeStation={activeStation}
        onSelectStation={handleSelectStation}
        progressFillRef={progressFillRef}
        reducedMotion={reducedMotion}
      />

      {/* Exact 500vh scroll runway + 100vh tail spacer (paired with 40px landing footer = 600vh total, maxScrollY = 500vh) */}
      {!reducedMotion && (
        <>
          <div
            ref={runwayRef}
            data-testid="scroll-runway"
            style={{ height: "calc(var(--landing-vh, 1svh) * 500)" }}
            aria-hidden="true"
          />
          <div
            style={{ height: "calc(var(--landing-vh, 1svh) * 100 - 40px)" }}
            aria-hidden="true"
          />
        </>
      )}
    </div>
  );
}
