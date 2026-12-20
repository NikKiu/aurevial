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
  { label: "Analysten-Upside & Konsens", weight: 45, desc: "Abstand zum mittleren Kursziel + Buy/Hold/Sell-Verteilung." },
  { label: "News-Sentiment", weight: 30, desc: "Keyword-Scoring aktueller DE/EN-Schlagzeilen." },
  { label: "Kurs-Momentum", weight: 25, desc: "30-Tage-Rendite und Abstand zum gleitenden Durchschnitt." },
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

      {/* 3. Live Preview & Transparent Scoring Architecture */}
      <motion.section
        {...revealProps}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch"
      >
        <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:col-span-7">
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight text-ink">
              Transparente Scoring-Architektur
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Kein Blackbox-Algorithmus: Jeder Score zwischen 0 und 100 setzt sich offen aus drei
              nachvollziehbaren Säulen zusammen. Fehlen einzelne Datenpunkte, werden Gewichte
              automatisch proportional umverteilt und sichtbar markiert.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            {SCORE_PILLARS.map((pillar) => (
              <div key={pillar.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{pillar.label}</span>
                  <span className="font-mono text-xs font-semibold text-brand tabular-nums">
                    {pillar.weight} %
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${pillar.weight}%` }}
                  />
                </div>
                <p className="text-xs text-ink-muted">{pillar.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 sm:p-8 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-brand">
              <ShieldCheck className="h-4 w-4" />
              <span className="font-mono text-xs font-medium uppercase tracking-wider">
                Live-Kontext
              </span>
            </div>
            <h3 className="text-xl font-semibold tracking-tight text-ink">
              {previewIndices ? "Aktuelle Leitindizes" : "Marktdaten & Sicherheit"}
            </h3>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {previewIndices
                ? "Frisch aus dem FastAPI-Backend abgerufen und mit 5-Minuten-TTL gecacht."
                : "Getrennte FastAPI- & Next.js-Architektur mit strenger CSP, Rate-Limiting, Input-Allowlists und HTTPS-only News-Bildern."}
            </p>
          </div>

          {previewIndices ? (
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {previewIndices.map((idx) => {
                const pos = (idx.change_percent ?? 0) >= 0;
                return (
                  <li key={idx.symbol} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">{idx.name}</p>
                      <p className="font-mono text-[11px] text-ink-muted">{idx.symbol}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-sm font-semibold text-ink">
                        {formatIndexPoints(idx.price)}
                      </p>
                      <p
                        className={`text-xs ${
                          pos
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatPercent(idx.change_percent)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5 font-mono text-xs">
              <div className="rounded-lg bg-elevated p-3">
                <p className="text-ink-muted">API-Schutz</p>
                <p className="mt-1 font-semibold text-ink">CORS + 429</p>
              </div>
              <div className="rounded-lg bg-elevated p-3">
                <p className="text-ink-muted">Caching</p>
                <p className="mt-1 font-semibold text-ink">5 Min. TTL</p>
              </div>
              <div className="rounded-lg bg-elevated p-3">
                <p className="text-ink-muted">Schwellenwert</p>
                <p className="mt-1 font-semibold text-ink">≥ 75 Buy</p>
              </div>
              <div className="rounded-lg bg-elevated p-3">
                <p className="text-ink-muted">Farbschema</p>
                <p className="mt-1 font-semibold text-ink">Auto / H / D</p>
              </div>
            </div>
          )}

          <Link
            href="/recommendations"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand transition hover:text-brand-hover"
          >
            Signale & Watchlist ansehen
            <ArrowRight className="h-4 w-4" />
          </Link>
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
