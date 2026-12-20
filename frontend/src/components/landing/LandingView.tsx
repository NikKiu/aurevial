"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { fetchMarketReport } from "@/lib/api";
import { formatIndexPoints, formatPercent } from "@/lib/format";
import { formatCurrencyCode } from "@/lib/marketHours";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { CinematicBackdrop } from "./CinematicBackdrop";
import { StoryStage } from "./StoryStage";

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function LandingView() {
  const heroRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();

  const [previewIndices, setPreviewIndices] = useState<IndexQuote[] | null>(null);
  const [previewNews, setPreviewNews] = useState<NewsItem[] | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const { scrollYProgress: heroRawProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const heroProgress = useSpring(heroRawProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  const heroCopyY = useTransform(
    heroProgress,
    [0, 1],
    shouldReduceMotion ? [0, 0] : [0, -52]
  );
  const heroCopyScale = useTransform(
    heroProgress,
    [0, 1],
    shouldReduceMotion ? [1, 1] : [1, 0.96]
  );
  const heroCopyOpacity = useTransform(
    heroProgress,
    [0, 0.78],
    shouldReduceMotion ? [1, 1] : [1, 0.12]
  );
  const scrollHintOpacity = useTransform(heroProgress, [0, 0.18], [1, 0]);

  // Silent, non-blocking fetch so the Hero & StoryStage enrich smoothly if the backend is awake.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchMarketReport(controller.signal)
      .then((res) => {
        if (!active) return;
        const validIndices = res.indices.filter((idx) => idx.price !== null);
        if (validIndices.length > 0) {
          setPreviewIndices(res.indices);
        }
        if (res.news.length > 0) {
          setPreviewNews(res.news.slice(0, 4));
        }
        if (res.updated_at) {
          setUpdatedAt(res.updated_at);
        }
      })
      .catch(() => {
        // Keep cinematic landing instant and uncluttered during backend cold-start.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const heroRibbonIndices = previewIndices
    ? previewIndices.filter((idx) => idx.price !== null).slice(0, 3)
    : [];

  const revealInitial = shouldReduceMotion
    ? { opacity: 1, y: 0, filter: "blur(0px)" }
    : { opacity: 0, y: 24, filter: "blur(8px)" };

  const revealTarget = { opacity: 1, y: 0, filter: "blur(0px)" };

  const closingReveal = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.25 },
        transition: { duration: 0.55, ease: EASE_EDITORIAL },
      };

  return (
    <div className="-mt-6 -mb-14 sm:-mt-8">
      {/* 1. Full-Viewport Cinematic Hero */}
      <section
        ref={heroRef}
        aria-label="MarketPulse Einführung"
        className="full-bleed relative flex min-h-[calc(100svh-4rem)] flex-col justify-between overflow-x-clip"
      >
        <CinematicBackdrop scrollProgress={heroProgress} />

        <motion.div
          style={{
            y: heroCopyY,
            scale: heroCopyScale,
            opacity: heroCopyOpacity,
          }}
          className="relative z-10 mx-auto my-auto flex w-full max-w-5xl flex-col items-center px-4 py-20 text-center sm:px-6 sm:py-24 lg:px-8"
        >
          <motion.p
            initial={revealInitial}
            animate={revealTarget}
            transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
            className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-brand sm:text-xs"
          >
            MarketPulse · Aktien · Marktdaten · News-Sentiment
          </motion.p>

          <h1 className="mt-6 text-4xl font-semibold tracking-[-0.035em] text-ink sm:text-6xl lg:text-[4.5rem] lg:leading-[1.04]">
            <motion.span
              initial={revealInitial}
              animate={revealTarget}
              transition={{ duration: 0.78, delay: 0.08, ease: EASE_EDITORIAL }}
              className="block"
            >
              Finanzmärkte klar lesen,
            </motion.span>
            <motion.span
              initial={revealInitial}
              animate={revealTarget}
              transition={{ duration: 0.78, delay: 0.18, ease: EASE_EDITORIAL }}
              className="block text-ink/85 dark:text-ink/90"
            >
              bevor der Lärm beginnt.
            </motion.span>
          </h1>

          <motion.p
            initial={revealInitial}
            animate={revealTarget}
            transition={{ duration: 0.72, delay: 0.28, ease: EASE_EDITORIAL }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg lg:text-xl"
          >
            Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und deine
            geräteübergreifende Watchlist — inszeniert für ruhige Entscheidungen.
          </motion.p>

          <motion.div
            initial={revealInitial}
            animate={revealTarget}
            transition={{ duration: 0.68, delay: 0.38, ease: EASE_EDITORIAL }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              id="hero-cta-market"
              href="/market"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(16,185,129,0.55)] transition hover:-translate-y-0.5 hover:bg-brand-hover"
            >
              Zum Markt-Report
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              id="hero-cta-news"
              href="/news"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface/75 px-6 py-3 text-sm font-semibold text-ink backdrop-blur-md transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-elevated/90"
            >
              News entdecken
            </Link>
          </motion.div>

          {/* Quiet live ticker ribbon / architectural cadence */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.5, ease: EASE_EDITORIAL }}
            className="mt-14 w-full max-w-2xl border-t border-line/70 pt-5"
          >
            {heroRibbonIndices.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 font-mono text-xs tabular-nums">
                {heroRibbonIndices.map((idx) => {
                  const pos = (idx.change_percent ?? 0) >= 0;
                  return (
                    <div key={idx.symbol} className="flex items-baseline gap-2">
                      <span className="font-semibold text-ink">{idx.name}</span>
                      <span className="text-ink-secondary">
                        {formatIndexPoints(idx.price)}{" "}
                        <span className="text-[10px] text-ink-muted">
                          {formatCurrencyCode(idx.currency)}
                        </span>
                      </span>
                      <span
                        className={
                          pos
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      >
                        {formatPercent(idx.change_percent)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                <span>5 Leitindizes</span>
                <span>0–100 Offenes Scoring</span>
                <span>15 Min. Cache-TTL</span>
              </div>
            )}
          </motion.div>
        </motion.div>

        {/* Minimal scroll cue at the bottom edge of the hero */}
        <motion.div
          style={{ opacity: scrollHintOpacity }}
          className="relative z-10 flex flex-col items-center gap-2 pb-6 sm:pb-8"
          aria-hidden="true"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-ink-muted">
            Scrollen
          </span>
          <div className="relative h-9 w-px overflow-hidden bg-line">
            {shouldReduceMotion ? (
              <span className="block h-3 w-full bg-brand/70" />
            ) : (
              <motion.span
                className="block h-4 w-full bg-gradient-to-b from-transparent via-brand to-transparent"
                animate={{ y: [-16, 40] }}
                transition={{
                  duration: 1.9,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            )}
          </div>
        </motion.div>
      </section>

      {/* 2. Scroll-Coupled 4-Chapter Storytelling Stage */}
      <StoryStage
        indices={previewIndices}
        news={previewNews}
        updatedAt={updatedAt}
      />

      {/* 3. Quiet Full-Bleed Cinematic Closing Band */}
      <section className="full-bleed relative overflow-x-clip border-t border-line bg-surface/50">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(680px circle at 50% 0%, rgba(16, 185, 129, 0.08), transparent 72%)",
          }}
        />
        <motion.div
          {...closingReveal}
          className="relative z-10 mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28 lg:px-8"
        >
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-brand">
            Starte jetzt
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl lg:text-5xl">
            Bereit für den heutigen Handelstag?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Öffne den aktuellen Markt-Report, prüfe die transparenten Watchlist-Signale oder
            synchronisiere deine Favoriten sicher über alle Geräte.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/market"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-brand-hover"
            >
              Markt-Report öffnen
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/recommendations"
              className="rounded-xl border border-line bg-canvas px-6 py-3 text-sm font-semibold text-ink transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-elevated"
            >
              Signale ansehen
            </Link>
            <Link
              href={user ? "/watchlist" : "/login"}
              className="rounded-xl px-4 py-3 text-sm font-medium text-ink-secondary transition hover:text-brand"
            >
              {user ? "Zur Watchlist →" : "Anmelden →"}
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
