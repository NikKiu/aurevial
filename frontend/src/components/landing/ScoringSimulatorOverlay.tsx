"use client";

import { useState } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { getIntlLocale } from "@/locales";
import { HudGlassCard } from "./HudGlassCard";

const WEIGHTS = {
  analyst: 0.45,
  sentiment: 0.3,
  momentum: 0.25,
} as const;

const EXAMPLES = {
  NVDA: { analyst: 82, sentiment: 70, momentum: 76 },
  "SAP.DE": { analyst: 76, sentiment: 65, momentum: 58 },
  "AFX.DE": { analyst: 68, sentiment: 61, momentum: 72 },
  TSLA: { analyst: 43, sentiment: 54, momentum: 78 },
} as const;

type ExampleTicker = keyof typeof EXAMPLES;
type Pillar = keyof typeof WEIGHTS;
type Recommendation = "strongBuy" | "watch" | "hold" | "avoid";
type ScoreInputs = { analyst: number; sentiment: number; momentum: number };

const TICKERS = Object.keys(EXAMPLES) as ExampleTicker[];
const SIGNAL_TIERS: { key: Recommendation; range: string }[] = [
  { key: "strongBuy", range: "75–100" },
  { key: "watch", range: "60–74" },
  { key: "hold", range: "40–59" },
  { key: "avoid", range: "0–39" },
];
const CIRCUMFERENCE = 2 * Math.PI * 42;

const RECOMMENDATION_STYLES: Record<Recommendation, string> = {
  strongBuy: "border-positive/35 bg-positive-soft text-positive",
  watch: "border-brand/35 bg-brand-soft text-brand",
  hold: "border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-200",
  avoid: "border-negative/35 bg-negative-soft text-negative",
};

function recommendationFor(score: number): Recommendation {
  if (score >= 75) return "strongBuy";
  if (score >= 60) return "watch";
  if (score >= 40) return "hold";
  return "avoid";
}

/**
 * Fully isolated interactive scoring simulator.
 * Owns all React state locally so slider/preset updates never recreate the 3D Canvas or master GSAP timeline.
 */
export function ScoringSimulatorOverlay() {
  const { locale, t } = useTranslation();
  const [ticker, setTicker] = useState<ExampleTicker>("NVDA");
  const [values, setValues] = useState<ScoreInputs>({ ...EXAMPLES.NVDA });

  const pillars: { key: Pillar; label: string; weightPct: number }[] = [
    { key: "analyst", label: t.landing.pillars.analystLabel, weightPct: 45 },
    { key: "sentiment", label: t.landing.pillars.sentimentLabel, weightPct: 30 },
    { key: "momentum", label: t.landing.pillars.momentumLabel, weightPct: 25 },
  ];

  const rawScore =
    values.analyst * WEIGHTS.analyst +
    values.sentiment * WEIGHTS.sentiment +
    values.momentum * WEIGHTS.momentum;
  const roundedScore = Math.round(rawScore);
  const recommendation = recommendationFor(roundedScore);

  const oneDecimal = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const twoDecimal = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const selectTicker = (nextTicker: ExampleTicker) => {
    setTicker(nextTicker);
    setValues({ ...EXAMPLES[nextTicker] });
  };

  return (
    <HudGlassCard className="w-full rounded-2xl p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 sm:pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-text">
            {t.landing.simulator.eyebrow}
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-ink sm:text-base">
            {t.landing.simulator.title}
          </h3>
        </div>
        <span className="rounded-full border border-gold/30 bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-gold-text shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] dark:shadow-[inset_0_1px_0_rgba(229,199,107,0.16)]">
          {t.landing.simulatedBadge}
        </span>
      </div>
      <div
        className="h-px w-full bg-gradient-to-r from-gold/40 via-line-strong/65 to-transparent"
        aria-hidden="true"
      />

      <div
        role="group"
        aria-label={t.landing.simulator.examplesAria}
        className="mt-2.5 flex flex-wrap gap-1.5 sm:mt-3"
      >
        {TICKERS.map((sample) => {
          const active = ticker === sample;
          return (
            <button
              key={sample}
              type="button"
              aria-pressed={active}
              onClick={() => selectTicker(sample)}
              className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                active
                  ? "border-brand bg-brand text-brand-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_-4px_rgba(17,34,77,0.35)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_4px_12px_-4px_rgba(212,175,55,0.35)]"
                  : "border-line bg-elevated/60 text-ink-secondary hover:-translate-y-0.5 hover:border-[#A67C1E]/40 hover:text-ink dark:hover:border-[#E5C76B]/45"
              }`}
            >
              {sample}
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:mt-4 sm:grid-cols-[minmax(0,1fr)_144px] sm:gap-4">
        <div
          role="group"
          aria-label={t.landing.simulator.slidersAria}
          className="space-y-2.5 sm:space-y-3"
        >
          {pillars.map(({ key, label, weightPct }) => (
            <label key={key} className="block">
              <span className="mb-1 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                <span className="truncate font-medium text-ink">{label}</span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-secondary">
                  {values[key]}
                  <span className="ml-1 text-ink-muted">· {weightPct}%</span>
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={values[key]}
                aria-label={label}
                aria-valuetext={`${values[key]} / 100`}
                onChange={(event) => {
                  const next = Number(event.currentTarget.value);
                  setValues((prev) => ({ ...prev, [key]: next }));
                }}
                className="h-1.5 w-full cursor-pointer accent-gold-text"
              />
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 sm:flex-col sm:justify-center sm:gap-1.5">
          <div
            role="progressbar"
            aria-label={t.landing.simulator.scoreLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={roundedScore}
            aria-valuetext={`${oneDecimal.format(rawScore)} / 100`}
            className="relative h-20 w-20 shrink-0 sm:h-28 sm:w-28"
          >
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-line-strong/60"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={CIRCUMFERENCE * (1 - rawScore / 100)}
                className="text-gold transition-[stroke-dashoffset] duration-200 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                data-testid="simulator-score"
                className="font-mono text-2xl font-bold leading-none text-ink tabular-nums sm:text-3xl"
              >
                {roundedScore}
              </span>
              <span className="mt-0.5 font-mono text-[9px] text-ink-muted">/ 100</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 sm:items-center sm:text-center">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-ink-muted sm:leading-tight">
              {t.landing.simulator.scoreLabel}
            </span>
            <span
              data-testid="simulator-signal"
              aria-live="polite"
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RECOMMENDATION_STYLES[recommendation]}`}
            >
              {t.landing.signalMeanings[recommendation]}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-line/70 bg-elevated/55 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <p
          data-testid="simulator-formula"
          className="font-mono text-[10px] leading-relaxed text-ink tabular-nums sm:text-[11px]"
        >
          {values.analyst} × {twoDecimal.format(WEIGHTS.analyst)} + {values.sentiment} ×{" "}
          {twoDecimal.format(WEIGHTS.sentiment)} + {values.momentum} ×{" "}
          {twoDecimal.format(WEIGHTS.momentum)} ={" "}
          <span className="font-semibold text-gold-text">{oneDecimal.format(rawScore)}</span>{" "}
          ≈ <span className="font-bold text-ink">{roundedScore}</span>
        </p>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {SIGNAL_TIERS.map(({ key, range }) => {
          const isCurrent = recommendation === key;
          return (
            <div
              key={key}
              className={`flex flex-col rounded-lg border px-2 py-1 text-[10px] transition-all duration-200 ${
                isCurrent
                  ? `${RECOMMENDATION_STYLES[key]} shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_6px_-2px_rgba(11,19,43,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_8px_-2px_rgba(0,0,0,0.4)]`
                  : "border-line/60 bg-elevated/35 text-ink-muted"
              }`}
            >
              <span className="truncate font-semibold">{t.landing.signalMeanings[key]}</span>
              <span className="font-mono text-[9px] tabular-nums opacity-85">{range}</span>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] leading-snug text-ink-muted">
        {t.landing.s2RedistributeNote} {t.landing.simulator.disclaimer}
      </p>
    </HudGlassCard>
  );
}
