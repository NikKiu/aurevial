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
import {
  ArrowRight,
  BarChart3,
  Newspaper,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

import { fetchMarketReport } from "@/lib/api";
import { formatIndexPoints, formatPercent } from "@/lib/format";
import type { IndexQuote } from "@/lib/types";
import { MarketScene3D } from "./MarketScene3D";

const FEATURES = [
  {
    href: "/market",
    title: "Markt-Report",
    description:
      "Täglicher Überblick über DAX, S&P 500, NASDAQ, Dow Jones & EURO STOXX 50 samt Top Movern und automatischem Tagesfazit.",
    Icon: BarChart3,
  },
  {
    href: "/news",
    title: "News-Hub",
    description:
      "Kuratierte Finanz- und Politiknachrichten im klaren Magazin-Grid mit Kategorie-Tabs, Ticker-Verknüpfung und Detail-Einordnung.",
    Icon: Newspaper,
  },
  {
    href: "/recommendations",
    title: "Kaufempfehlungen",
    description:
      "Automatisierte Watchlist mit transparentem 0–100-Score, Signal-Filtern (Strong Buy bis Avoid) und Analysten-Upside.",
    Icon: TrendingUp,
  },
  {
    href: "/stock",
    title: "Ticker-Tiefenanalyse",
    description:
      "Interaktive 1M/6M/1Y-Kurscharts, SMA-30-Trendlinie, Analysten-Kurszielspanne und vollständige Score-Aufschlüsselung.",
    Icon: Search,
  },
];

const SCORE_PILLARS = [
  {
    label: "Analysten-Upside & Konsens",
    weight: 45,
    desc: "Abstand des aktuellen Kurses zum durchschnittlichen Analysten-Kursziel sowie Buy/Hold/Sell-Verteilung.",
  },
  {
    label: "News-Sentiment",
    weight: 30,
    desc: "Automatisierte Auswertung aktueller Markt- und Unternehmensschlagzeilen.",
  },
  {
    label: "Kurs-Momentum",
    weight: 25,
    desc: "Kurzfristige Performance der letzten 30 Tage und Trendverhalten gegenüber dem gleitenden Durchschnitt.",
  },
];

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
    badgeClass:
      "border-teal-500/25 bg-teal-500/12 text-teal-700 dark:text-teal-300",
  },
  {
    range: "40–59",
    signal: "Hold",
    meaning: "Halten / Neutral",
    badgeClass:
      "border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300",
  },
  {
    range: "0–39",
    signal: "Avoid",
    meaning: "Meiden / Vorsicht",
    badgeClass:
      "border-rose-500/25 bg-rose-500/12 text-rose-700 dark:text-rose-300",
  },
];

export function LandingView() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const [previewIndices, setPreviewIndices] = useState<IndexQuote[] | null>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    restDelta: 0.001,
  });

  const sceneY = useTransform(smoothProgress, [0, 0.45], [0, shouldReduceMotion ? 0 : -28]);
  const copyY = useTransform(smoothProgress, [0, 0.45], [0, shouldReduceMotion ? 0 : 18]);

  // Silent, non-blocking live preview of major indices if the backend is already awake.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchMarketReport(controller.signal)
      .then((res) => {
        if (!active) return;
        const valid = res.indices.filter((idx) => idx.price !== null).slice(0, 3);
        if (valid.length > 0) setPreviewIndices(valid);
      })
      .catch(() => {
        // Keep landing page fast and clean if backend is cold-starting.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const revealProps = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div ref={containerRef} className="space-y-20 pb-8 sm:space-y-28">
      {/* 1. Hero Section with 3D Scroll Scene */}
      <section className="grid grid-cols-1 items-center gap-10 pt-4 lg:grid-cols-12 lg:gap-12 lg:pt-8">
        <motion.div style={{ y: copyY }} className="space-y-6 lg:col-span-6">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
            Aktien · Marktdaten · News-Sentiment
          </p>

          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:leading-[1.08]">
            Finanzmärkte klar lesen, bevor der Lärm beginnt.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            MarketPulse bündelt Live-Indizes, Analysten-Kursziele, Kurs-Momentum und kuratierte
            Marktnachrichten in einem ruhigen, transparenten Workspace — optimiert für Hell- und
            Dunkelmodus.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              id="hero-cta-market"
              href="/market"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Zum Markt-Report
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              id="hero-cta-news"
              href="/news"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-elevated"
            >
              News entdecken
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-line pt-5">
            <div>
              <p className="font-mono text-xl font-semibold text-ink tabular-nums">5</p>
              <p className="text-xs text-ink-muted">Leitindizes</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-ink tabular-nums">14</p>
              <p className="text-xs text-ink-muted">Watchlist-Werte</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-ink tabular-nums">0–100</p>
              <p className="text-xs text-ink-muted">Offenes Scoring</p>
            </div>
          </div>
        </motion.div>

        <motion.div style={{ y: sceneY }} className="lg:col-span-6">
          <MarketScene3D scrollProgress={smoothProgress} />
        </motion.div>
      </section>

      {/* 2. Use Case & Features */}
      <motion.section {...revealProps} className="space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Ein Werkzeug statt fünf offener Tabs
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
            Vom schnellen Morgencheck über tiefgehende Einzeltitel-Bewertungen bis zur strukturierten
            Nachrichten-Einordnung — klar getrennt und jederzeit nachvollziehbar.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ href, title, description, Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 transition hover:border-brand/50 hover:shadow-sm"
            >
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-ink">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{description}</p>
              </div>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                Öffnen
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* 3. Methodology, Signal Scale & Live Context */}
      <motion.section id="methodik" {...revealProps} className="space-y-8 scroll-mt-24">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
            Methodik &amp; Transparenz
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            So entstehen unsere Signale
          </h2>
          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
            Kein Blackbox-Algorithmus: Jeder Score zwischen 0 und 100 Punkten und die abgeleitete
            Kaufempfehlung lassen sich direkt aus drei offen gewichteten Säulen nachvollziehen.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left: 3 Weighted Score Pillars + Re-weighting Note */}
          <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:col-span-7">
            <div className="space-y-5">
              <div className="space-y-1">
                <h3 className="text-xl font-semibold tracking-tight text-ink">
                  Die drei Score-Säulen (0–100 Punkte)
                </h3>
                <p className="text-sm text-ink-secondary">
                  Alle verfügbaren Kennzahlen werden auf eine gemeinsame Skala normiert und gemäß
                  ihrer Basisgewichtung zusammengeführt.
                </p>
              </div>

              <div className="space-y-5">
                {SCORE_PILLARS.map((pillar) => (
                  <div key={pillar.label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{pillar.label}</span>
                      <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                        {pillar.weight} %
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${pillar.weight}%` }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-ink-muted">{pillar.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-line bg-elevated/70 p-4 text-xs leading-relaxed text-ink-secondary">
              <span className="font-semibold text-ink">Automatische Umgewichtung:</span> Fehlen
              bei einem Wert einzelne Datenpunkte (z.&nbsp;B. keine Analysten-Kursziele oder zu
              wenige Schlagzeilen), werden die übrigen Säulen automatisch proportional auf 100&nbsp;%
              neu gewichtet und im Score-Detail offen ausgewiesen.
            </div>
          </div>

          {/* Right: 4-Tier Signal Scale */}
          <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:col-span-5">
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-xl font-semibold tracking-tight text-ink">
                  Signal-Skala auf einen Blick
                </h3>
                <p className="text-sm text-ink-secondary">
                  Anhand des berechneten Gesamt-Scores wird jedes Wertpapier einer klaren
                  Signalkategorie zugeordnet.
                </p>
              </div>

              <ul className="divide-y divide-line border-y border-line">
                {SIGNAL_SCALE.map((tier) => (
                  <li
                    key={tier.signal}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-16 font-mono text-xs font-semibold text-ink tabular-nums">
                        {tier.range}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.badgeClass}`}
                      >
                        {tier.signal}
                      </span>
                    </div>
                    <span className="text-right text-xs font-medium text-ink-secondary">
                      {tier.meaning}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/recommendations"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand transition hover:text-brand-hover"
            >
              Signale &amp; Watchlist ansehen
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Compact Live Index Preview / Architecture Strip */}
        <div className="rounded-2xl border border-line bg-surface px-6 py-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2.5 text-sm">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand" />
              <span className="text-ink-secondary">
                {previewIndices
                  ? "Aktuelle Leitindizes — frisch aus dem FastAPI-Backend mit 15-Minuten-TTL gecacht."
                  : "Getrennte FastAPI- & Next.js-Architektur mit strenger CSP, Rate-Limiting, Input-Allowlists und 15-Minuten-TTL."}
              </span>
            </div>

            {previewIndices ? (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {previewIndices.map((idx) => {
                  const pos = (idx.change_percent ?? 0) >= 0;
                  return (
                    <div key={idx.symbol} className="flex items-baseline gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-ink">{idx.name}</span>
                      <span className="text-ink-secondary">{formatIndexPoints(idx.price)}</span>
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
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs text-ink-muted">
                <span>CORS + 429</span>
                <span>15 Min. TTL</span>
                <span>HTTPS-only</span>
                <span>Auto / Hell / Dunkel</span>
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* 4. Final Call to Action */}
      <motion.section
        {...revealProps}
        className="rounded-2xl border border-line bg-surface px-6 py-10 text-center sm:px-10 sm:py-14"
      >
        <h2 className="mx-auto max-w-2xl text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Bereit für den heutigen Marktüberblick?
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">
          Starte direkt im aktuellen Tages-Report oder lies die kuratierten Markt- und
          Unternehmensnachrichten in der Detail-Ansicht.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/market"
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            Markt-Report öffnen
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/news"
            className="rounded-xl border border-line bg-canvas px-5 py-3 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-elevated"
          >
            Zum News-Hub
          </Link>
        </div>
      </motion.section>
    </div>
  );
}
