"use client";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { interpolate } from "@/locales";

function getScoreColor(score: number): { stroke: string; text: string; bg: string } {
  if (score >= 75) {
    return {
      stroke: "var(--positive)",
      text: "text-positive",
      bg: "bg-positive-soft",
    };
  }
  if (score >= 60) {
    return {
      stroke: "var(--brand)",
      text: "text-brand",
      bg: "bg-brand-soft",
    };
  }
  if (score >= 40) {
    return {
      stroke: "#d97706",
      text: "text-amber-800 dark:text-amber-300",
      bg: "bg-amber-500/12",
    };
  }
  return {
    stroke: "var(--negative)",
    text: "text-negative",
    bg: "bg-negative-soft",
  };
}

export function ScoreBadge({
  score,
  size = "md",
}: {
  score: number;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = getScoreColor(clamped);

  if (size === "sm") {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${color.bg} ${color.text}`}
      >
        {clamped}
      </span>
    );
  }

  const radius = size === "lg" ? 27 : 17;
  const dimension = size === "lg" ? 68 : 44;
  const strokeWidth = size === "lg" ? 5.2 : 3.8;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: dimension, height: dimension }}
      aria-label={interpolate(t.stock.scoreAria, { score: clamped })}
    >
      <svg
        className="-rotate-90"
        width={dimension}
        height={dimension}
        viewBox={`0 0 ${dimension} ${dimension}`}
      >
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          className="stroke-elevated"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className={`font-mono font-bold tabular-nums ${color.text} ${
          size === "lg" ? "text-lg" : "text-xs"
        }`}
      >
        {clamped}
      </span>
    </div>
  );
}
