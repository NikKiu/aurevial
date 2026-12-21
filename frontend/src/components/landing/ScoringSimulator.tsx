"use client";

import { useEffect, useState } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { TiltGlassCard } from "@/components/ui/SpotlightCard";
import { getIntlLocale } from "@/locales";

const WEIGHTS = {
  analyst: 45,
  sentiment: 30,
  momentum: 25,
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

export interface ScoringModel {
  ticker: string;
  score: number;
  signal: string;
}

interface ScoringSimulatorProps {
  onModelChange?: (model: ScoringModel) => void;
}

const TICKERS = Object.keys(EXAMPLES) as ExampleTicker[];
const CIRCUMFERENCE = 276.46;

const RECOMMENDATION_STYLES: Record<Recommendation, string> = {
  strongBuy: "border-positive/30 bg-positive-soft text-positive",
  watch: "border-brand/30 bg-brand-soft text-brand",
  hold: "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:text-amber-200",
  avoid: "border-negative/30 bg-negative-soft text-negative",
};

function recommendationFor(score: number): Recommendation {
  if (score >= 75) return "strongBuy";
  if (score >= 60) return "watch";
  if (score >= 40) return "hold";
  return "avoid";
}

export function ScoringSimulator({ onModelChange }: ScoringSimulatorProps) {
  const { locale, t } = useTranslation();
  const [ticker, setTicker] = useState<ExampleTicker>("NVDA");
  const [values, setValues] = useState<ScoreInputs>({ ...EXAMPLES.NVDA });
  const pillars: { key: Pillar; label: string }[] = [
    { key: "analyst", label: t.landing.pillars.analystLabel },
    { key: "sentiment", label: t.landing.pillars.sentimentLabel },
    { key: "momentum", label: t.landing.pillars.momentumLabel },
  ];
  const score =
    values.analyst * (WEIGHTS.analyst / 100) +
    values.sentiment * (WEIGHTS.sentiment / 100) +
    values.momentum * (WEIGHTS.momentum / 100);
  const roundedScore = Math.round(score);
  const recommendation = recommendationFor(score);
  const numberFormat = new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  useEffect(() => {
    onModelChange?.({
      ticker,
      score: roundedScore,
      signal: t.landing.signalMeanings[recommendation],
    });
  }, [onModelChange, recommendation, roundedScore, ticker, t.landing.signalMeanings]);

  const selectTicker = (nextTicker: ExampleTicker) => {
    setTicker(nextTicker);
    setValues({ ...EXAMPLES[nextTicker] });
  };

  return (
    <TiltGlassCard className="rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">
            {t.landing.simulator.eyebrow}
          </p>
          <h3 className="mt-1 text-base font-semibold text-ink">
            {t.landing.simulator.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {t.landing.simulator.hint}
          </p>
        </div>
        <span className="rounded-full border border-line bg-elevated/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
          {ticker}
        </span>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          {t.landing.simulator.examplesAria}
        </p>
        <div role="group" aria-label={t.landing.simulator.examplesAria} className="flex flex-wrap gap-2">
          {TICKERS.map((sample) => (
            <button
              key={sample}
              type="button"
              aria-pressed={ticker === sample}
              onClick={() => selectTicker(sample)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
                ticker === sample
                  ? "border-brand bg-brand text-brand-ink"
                  : "border-line bg-surface text-ink-secondary hover:border-gold-text hover:text-ink"
              }`}
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_138px]">
        <div role="group" aria-label={t.landing.simulator.slidersAria} className="space-y-4">
          {pillars.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-ink">{label}</span>
                <span className="shrink-0 font-mono tabular-nums text-ink-secondary">
                  {values[key]}
                  <span className="ml-1 text-ink-muted">
                    · {WEIGHTS[key]}%
                  </span>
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
                  const value = Number(event.currentTarget.value);
                  setValues((current) => ({ ...current, [key]: value }));
                }}
                className="h-2 w-full cursor-pointer accent-gold-text"
              />
            </label>
          ))}
        </div>

        <div className="flex flex-col items-center justify-center">
          <div
            role="progressbar"
            aria-label={t.landing.simulator.scoreLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={roundedScore}
            aria-valuetext={`${numberFormat.format(score)} / 100`}
            className="relative h-32 w-32"
          >
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-line"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={CIRCUMFERENCE * (1 - score / 100)}
                className="text-gold transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-3xl font-bold leading-none text-ink tabular-nums">
                {roundedScore}
              </span>
              <span className="mt-1 font-mono text-[10px] text-ink-muted">/ 100</span>
            </div>
          </div>
          <span className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            {t.landing.simulator.scoreLabel}
          </span>
          <span
            aria-live="polite"
            className={`mt-2 rounded-full border px-3 py-1 text-xs font-semibold ${RECOMMENDATION_STYLES[recommendation]}`}
          >
            {t.landing.signalMeanings[recommendation]}
          </span>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-line bg-elevated/55 px-3.5 py-3">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          {t.landing.simulator.formulaLabel}
        </p>
        <p className="mt-1 font-mono text-xs leading-relaxed text-ink tabular-nums">
          {values.analyst} × 45% + {values.sentiment} × 30% + {values.momentum} × 25% ={" "}
          <span className="font-bold text-gold-text">{numberFormat.format(score)}</span>
        </p>
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-ink-muted">
        {t.landing.simulator.disclaimer}
      </p>
    </TiltGlassCard>
  );
}
